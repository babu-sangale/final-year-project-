from pathlib import Path
import json, math, joblib, pandas as pd, sklearn
ROOT=Path(__file__).resolve().parents[1]
model=None

def metrics():
    return json.loads((ROOT/'evaluation/metrics.json').read_text())

def predict(data):
    global model
    meta=metrics(); names=meta['features']
    if data.get('source')!='simulation':raise ValueError('Only simulated features supported')
    f=data.get('features',{})
    if set(f)!=set(names) or any(type(v) not in (int,float) or not math.isfinite(v) or abs(v)>1e6 for v in f.values()):raise ValueError('Invalid features')
    if meta['sklearn_version']!=sklearn.__version__:raise ValueError('Retrain model using installed scikit-learn version')
    if model is None:model=joblib.load(ROOT/'models/random_forest.joblib')
    probs=model.predict_proba(pd.DataFrame([[f[k] for k in names]],columns=names))[0]; scores=dict(zip(model.classes_,map(float,probs))); label=max(scores,key=scores.get)
    return {'prediction':label,'scores':scores,'source':'synthetic model','uncertain':scores[label]<.7}
