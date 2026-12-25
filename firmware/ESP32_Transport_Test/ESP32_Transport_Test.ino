// Transport test only: no sensors connected. All values are synthetic.
#include <WiFi.h>
#include <WebServer.h>
const char* ssid="YOUR_WIFI_SSID";
const char* password="YOUR_WIFI_PASSWORD";
const bool enableWiFi=false; // Set true and enter credentials for LAN testing.
WebServer server(80);
const char* packet="{\"version\":1,\"device_id\":\"ESP32-TEST-001\",\"source\":\"simulation\",\"scenario\":\"Normal\",\"temperature_c\":32.5,\"vibration_rms\":0.42,\"current_rms_a\":1.82,\"rpm\":1450}";
void setup(){Serial.begin(115200);if(enableWiFi){WiFi.begin(ssid,password);server.on("/sensor-data",[]{server.send(200,"application/json",packet);});server.begin();}}
void loop(){if(enableWiFi)server.handleClient();static unsigned long last=0;if(millis()-last>=1000){last=millis();Serial.println(packet);}}
