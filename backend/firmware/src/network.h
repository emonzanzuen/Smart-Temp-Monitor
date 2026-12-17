#pragma once
#include "types.h"

namespace Network {
  void begin(SystemState& state);
  void loop(SystemState& state);
  void publishNow(const SystemState& state);
  bool saveWifiCredentials(SystemState& state, const char* ssid, const char* password);
  void resetWifiCredentials(SystemState& state);
  void forceLocalAp(SystemState& state);
}
