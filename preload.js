const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('reportFiles',{save:(kind,content)=>ipcRenderer.invoke('report:save',kind,content)});
contextBridge.exposeInMainWorld('connectivity',{request:(action,config)=>ipcRenderer.invoke('connectivity:request',action,config)});
