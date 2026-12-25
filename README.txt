Motor Guard V2.6 — Connectivity laboratory
Back up V2.5; copy all files into existing project. Keep node_modules and package files.
Terminal 1: python -m venv .venv
Terminal 1: .venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Terminal 1: .venv\Scripts\python.exe backend\server.py
Terminal 2: npm.cmd start
Open ESP32 connectivity. Virtual > Connect/apply; wait for fresh packet. Tick use virtual packets, then Start. Scenario changes are made in connectivity page; apply again and restart monitoring. Untick to return to internal simulation. Stop server with Ctrl+C. No EXE build yet.
USB later: upload firmware transport test with Arduino IDE ESP32 board package, close serial monitor, refresh ports, choose COM port and connect. Wi-Fi later: edit sketch credentials and enableWiFi, connect on same trusted private LAN, find IP in router DHCP list, enter IP and connect. Test sketch always sends synthetic data; do not use it as real sensor firmware. Never expose backend or ESP32 to internet.
USB/Wi-Fi packet preview only; no real data enters simulation archive/FFT/diagnosis. Real sensor acquisition, timing, calibration, and validated waveforms are future work. Virtual dashboard FFT is still synthesized by JavaScript from received scalar values. Uses local HTTP polling, not WebSocket. Virtual and internal simulation archive share the existing simulation schema; no physical data is saved. Source switch resets current monitoring session. Backend must be launched separately. No motor control or electrical wiring included.

V2.9 ML upgrade (supersedes version number above)
Install: .venv\Scripts\python.exe -m pip install -r machine_learning\requirements.txt
Train locally (recommended for compatibility): .venv\Scripts\python.exe machine_learning\train_model.py
Default 100,000 rows; --runs 400 creates 200,000 rows. Stop backend before retraining, then restart it. Pretrained joblib created with scikit-learn 1.8.0, NumPy 2.3.5, Python 3.13.5; only load trusted local model files. Retraining recreates dataset, metrics and model using installed libraries.
Start backend and Electron in separate terminals as above. Start monitoring and open ML laboratory; refresh evaluation if backend was offline on startup. Predictions use nine numeric features, no scenario label passed to model. Rule diagnosis and history remain separate. The dashboard scenario still drives synthetic waveform generation and 3D visualization. No actual hardware inference. Synthetic accuracy is not industrial accuracy; tree vote fractions are not calibrated confidence. Dataset is compressed CSV, 100,000 rows, generated from distinct simulated runs with separate seeds. Model test data shares simulator assumptions; no independent physical validation. No EXE build yet.
