#pragma once
#include "types.h"

namespace LocalPortal {
  void begin(SystemState& state);
  void end();
  void loop();
  bool isRunning();
}
