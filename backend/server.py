"""Local connectivity service. Run with Python 3.10+; serial is optional."""
import sys, os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import json, math, random, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
PROFILES={'Normal':[32.5,.42,1.82,1450],'Imbalance':[39.2,2.85,2.12,1420],'Bearing Fault':[56.8,4.62,2.45,1380],'Overload':[74.5,1.82,4.8,1210]}
KEYS=['temperature_c','vibration_rms','current_rms_a','rpm']
lock=threading.Lock(); latest=None; mode='virtual'; scenario='Normal'; port=None; generation=0; error=''; seq=0

def validate(p):
    if not isinstance(p,dict) or p.get('source') not in ('simulation','hardware') or p.get('version')!=1: raise ValueError('Invalid packet version/source')
    if not isinstance(p.get('device_id'),str) or not 0<len(p['device_id'])<=80: raise ValueError('Invalid device ID')
    for k in KEYS:
        v=p.get(k)
        if type(v) not in (int,float) or not math.isfinite(v) or abs(v)>1e6 or (k!='temperature_c' and v<0): raise ValueError('Invalid '+k)
    if p['source']=='simulation' and p.get('scenario') not in PROFILES: raise ValueError('Invalid scenario')
    return {k:p[k] for k in ['version','device_id','source',*KEYS]} | {'scenario':p.get('scenario') if p['source']=='simulation' else None}

def publish(p,g):
    global latest,seq,error
    p=validate(p)
    with lock:
        if g!=generation:return
        seq+=1; latest=p|{'sequence':seq,'received_at':time.time()};error=''

def worker(g,m,config):
    global error
    try:
        if m=='serial':
            import serial
            with serial.Serial(config['port'],115200,timeout=1) as s:
                while g==generation:
                    line=s.read_until(b'\n',8192)
                    if not line:continue
                    try:publish(json.loads(line),g)
                    except (ValueError,UnicodeError) as e:
                        with lock:
                            if g==generation:error=str(e)
        elif m=='wifi':
            # Explicit private IPv4 address only; no proxy or redirects.
            import ipaddress
            ip=ipaddress.IPv4Address(config['host'])
            if not any(ip in ipaddress.IPv4Network(n) for n in ['10.0.0.0/8','172.16.0.0/12','192.168.0.0/16']):raise ValueError('Use ESP32 private LAN IPv4 address')
            class NoRedirect(urllib.request.HTTPRedirectHandler):
                def redirect_request(self,*a,**k):return None
            opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
            while g==generation:
                try:
                    with opener.open(f'http://{ip}/sensor-data',timeout=2) as r:publish(json.loads(r.read(8192)),g)
                except Exception as e:
                    with lock:
                        if g==generation:error=str(e)
                time.sleep(1)
        else:
            while g==generation:
                with lock: sc=scenario
                vals=[max(0,v+random.uniform(-n,n)) for v,n in zip(PROFILES[sc],[.15,.04,.03,3])]
                publish(dict(zip(KEYS,vals))|{'version':1,'device_id':'ESP32-VIRTUAL-001','source':'simulation','scenario':sc},g);time.sleep(1)
    except Exception as e:
        with lock:
            if g==generation:error=str(e)

def configure(m,c):
    global generation,mode,latest,error,scenario
    with lock:
        generation+=1;g=generation;mode=m;latest=None;error='';scenario=c.get('scenario','Normal')
    if m!='disconnected':threading.Thread(target=worker,args=(g,m,c),daemon=True).start()

class Handler(BaseHTTPRequestHandler):
    def reply(self,obj,status=200):
        data=json.dumps(obj,allow_nan=False).encode();self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
    def do_GET(self):
        if self.path=='/ml/metrics':
            try:
                from machine_learning.inference import metrics
                self.reply(metrics())
            except Exception as e:self.reply({'error':str(e)},503)
        elif self.path=='/status':
            with lock:self.reply({'mode':mode,'packet':latest,'fresh':bool(latest and time.time()-latest['received_at']<3),'error':error})
        elif self.path=='/ports':
            try:
                from serial.tools.list_ports import comports
                self.reply({'ports':[p.device for p in comports()]})
            except ImportError:self.reply({'ports':[],'error':'Install pyserial for USB'})
        else:self.reply({'error':'Not found'},404)
    def do_POST(self):
        global scenario
        try:
            if self.path=='/ml/predict':
                n=int(self.headers.get('Content-Length','0'))
                if self.headers.get('Content-Type')!='application/json' or not 0<n<=4096:raise ValueError('Invalid request')
                from machine_learning.inference import predict
                return self.reply(predict(json.loads(self.rfile.read(n))))
            if self.path!='/configure':return self.reply({'error':'Not found'},404)
            if self.headers.get('Content-Type')!='application/json':raise ValueError('JSON required')
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=4096:raise ValueError('Invalid request size')
            c=json.loads(self.rfile.read(n));m=c.get('mode')
            if m not in ('virtual','serial','wifi','disconnected'):raise ValueError('Invalid mode')
            if c.get('scenario','Normal') not in PROFILES:raise ValueError('Invalid scenario')
            if m=='serial':
                from serial.tools.list_ports import comports
                if c.get('port') not in [p.device for p in comports()]:raise ValueError('Select an available port')
            configure(m,c);self.reply({'ok':True})
        except Exception as e:self.reply({'error':str(e)},400)
    def log_message(self,*args):pass
if __name__=='__main__':
    configure('virtual',{})
    server=ThreadingHTTPServer(('127.0.0.1',int(os.environ.get('MOTORGUARD_PORT','8765'))),Handler)
    print(f'Motor Guard backend: http://127.0.0.1:{server.server_port}',flush=True)
    server.serve_forever()
