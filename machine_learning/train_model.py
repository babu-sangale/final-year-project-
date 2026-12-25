"""Reproducible synthetic-only training; independent simulated runs."""
from pathlib import Path
import json, argparse, platform
import numpy as np
import pandas as pd
import sklearn, joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score
ROOT=Path(__file__).resolve().parents[1]
CLASSES=['Normal','Imbalance','Bearing Fault','Overload']
FEATURES=['temperature_c','vibration_rms','current_rms_a','rpm','peak','std','crest','kurtosis','dominant_hz']

def generate(runs,seed,split):
    rng=np.random.default_rng(seed); chunks=[]; t=np.arange(1024)/1024
    profiles=[[32.5,.42,1.82,1450],[39.2,2.85,2.12,1420],[56.8,4.62,2.45,1380],[74.5,1.82,4.8,1210]]
    for c,p in enumerate(profiles):
        for run in range(runs):
            n=100; center=np.array(p)+rng.normal(0,[5,.25,.25,35]); vals=center+rng.normal(0,[3,.20,.18,20],(n,4)); vals[:,1:]=np.maximum(vals[:,1:],[.06,.05,100]); phase=rng.uniform(0,2*np.pi,(n,1)); a=2*np.pi*vals[:,3:4]/60*t+phase
            noise=rng.normal(0,.09,(n,1024)); h=rng.uniform(.08,.22,(n,1)); wave=np.sin(a)+h*np.sin(2*a)+noise
            if c==1:wave=2.5*np.sin(a)+h*np.sin(2*a)+noise
            if c==2:wave=.55*np.sin(a)+(.6+.5*np.sin(a))*np.sin(2*np.pi*rng.uniform(115,160,(n,1))*t)+noise*2
            if c==3:wave=.8*np.sin(a)+rng.uniform(.45,.85,(n,1))*np.sin(2*np.pi*100*t)+noise
            wave-=wave.mean(axis=1,keepdims=True); wave*=vals[:,1:2]/np.sqrt((wave**2).mean(axis=1,keepdims=True)); sd=wave.std(axis=1); peak=np.abs(wave).max(axis=1); spectrum=np.abs(np.fft.rfft(wave*np.hanning(1024),axis=1)); dom=1+np.argmax(spectrum[:,1:],axis=1)
            df=pd.DataFrame(np.column_stack([vals,peak,sd,peak/vals[:,1],(wave/sd[:,None]).__pow__(4).mean(axis=1),dom]),columns=FEATURES);df['label']=CLASSES[c];df['run_id']=f'{split}-{c}-{run}';df['source']='synthetic';df['split']=split;chunks.append(df)
    return pd.concat(chunks,ignore_index=True)

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--runs',type=int,default=200);args=parser.parse_args();assert args.runs>=10
    train=generate(args.runs,42,'train');test=generate(max(2,args.runs//4),912,'test');assert not set(train.run_id)&set(test.run_id)
    for d in ['datasets','models','evaluation']:(ROOT/d).mkdir(exist_ok=True)
    pd.concat([train,test]).to_csv(ROOT/'datasets/synthetic_motor_data.csv.gz',index=False,compression='gzip',float_format='%.7g')
    model=RandomForestClassifier(n_estimators=160,max_depth=18,min_samples_leaf=3,n_jobs=4,random_state=42);model.fit(train[FEATURES],train.label);pred=model.predict(test[FEATURES]);tr=model.predict(train[FEATURES]);report={'source':'synthetic only','train_rows':len(train),'test_rows':len(test),'train_runs':train.run_id.nunique(),'test_runs':test.run_id.nunique(),'train_accuracy':accuracy_score(train.label,tr),'test_accuracy':accuracy_score(test.label,pred),'classes':CLASSES,'confusion_matrix':confusion_matrix(test.label,pred,labels=CLASSES).tolist(),'classification_report':classification_report(test.label,pred,labels=CLASSES,output_dict=True,zero_division=0),'feature_importance':dict(zip(FEATURES,model.feature_importances_.tolist())),'sklearn_version':sklearn.__version__,'numpy_version':np.__version__,'python_version':platform.python_version(),'features':FEATURES}
    joblib.dump(model,ROOT/'models/random_forest.joblib',compress=3);(ROOT/'evaluation/metrics.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':main()
