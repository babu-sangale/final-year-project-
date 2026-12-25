const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('node:path');
function createWindow() {
  const win = new BrowserWindow({ width: 1440, height: 900, minWidth: 900, minHeight: 650,
    title: 'Motor Guard V2.9 | Team Vertex', autoHideMenuBar: true,
    backgroundColor: '#0b1220', webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, preload: path.join(__dirname, "preload.js") } });
  win.webContents.setWindowOpenHandler(() => ({action:'deny'}));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, 'index.html'));
  win.maximize();
}
const {spawn}=require('node:child_process');
let backendChild=null, backendBase='http://127.0.0.1:8765';
function launchBundledBackend(){
 return new Promise((resolve,reject)=>{
  const exe=path.join(process.resourcesPath,'backend','MotorGuardBackend.exe');
  let output='', settled=false;
  const child=spawn(exe,[],{windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,MOTORGUARD_PORT:'0'}});
  backendChild=child;
  const finish=(error)=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve();};
  const timer=setTimeout(()=>finish(new Error('Backend startup timed out')),60000);
  child.stdout.on('data',chunk=>{output=(output+chunk.toString()).slice(-8192);const m=output.match(/Motor Guard backend: http:\/\/127\.0\.0\.1:(\d+)/);if(m){backendBase='http://127.0.0.1:'+m[1];finish();}});
  child.stderr.on('data',chunk=>{output=(output+chunk.toString()).slice(-8192);});
  child.on('error',finish);
  child.on('exit',code=>finish(new Error('Backend exited '+code+'\n'+output)));
 });
}
app.whenReady().then(async()=>{if(app.isPackaged){try{await launchBundledBackend();}catch(e){dialog.showErrorBox('Motor Guard backend',String(e));app.quit();return;}}createWindow();});
app.on('before-quit',()=>{if(backendChild)backendChild.kill();});
app.on('window-all-closed', () => app.quit());

const fs = require('node:fs/promises');
const {pathToFileURL}=require('node:url');
ipcMain.handle('report:save', async (event,kind,content)=>{
 if(event.senderFrame.url!==pathToFileURL(path.join(__dirname,'index.html')).href) throw Error('Invalid report origin');
 if(!['pdf','sensor','alerts','events'].includes(kind)||typeof content!=='string'||content.length>12000000) throw Error('Invalid report content');
 const pdf=kind==='pdf'; const ext=pdf?'pdf':'csv';
 const result=await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender),{defaultPath:`MotorGuard-${kind}-${new Date().toISOString().slice(0,10)}.${ext}`,filters:[{name:pdf?'PDF report':'CSV data',extensions:[ext]}]});
 if(result.canceled||!result.filePath)return {canceled:true};
 if(!pdf){await fs.writeFile(result.filePath,'\uFEFF'+content,'utf8');return {saved:true};}
 const report=new BrowserWindow({show:false,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,javascript:false}});
 try{await report.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(content));const bytes=await report.webContents.printToPDF({printBackground:true,preferCSSPageSize:true});await fs.writeFile(result.filePath,bytes);return {saved:true};}finally{if(!report.isDestroyed())report.destroy();}
});

ipcMain.handle('connectivity:request',async(event,action,config)=>{
 if(event.senderFrame.url!==pathToFileURL(path.join(__dirname,'index.html')).href)throw Error('Invalid origin');
 if(!['status','ports','configure','ml/metrics','ml/predict'].includes(action))throw Error('Invalid action');
 const opts={signal:AbortSignal.timeout(3500)};
 if(['configure','ml/predict'].includes(action)){opts.method='POST';opts.headers={'Content-Type':'application/json'};opts.body=JSON.stringify(config);if(opts.body.length>4096)throw Error('Invalid config');}
 const res=await fetch(backendBase+'/'+action,opts);const data=await res.json();if(!res.ok)throw Error(data.error||'Backend error');return data;
});
