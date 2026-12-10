#pragma once
#include "types.h"

namespace Sensors {
  void begin();
  // Memperbarui pembacaan secara non-blocking; mengembalikan true jika ada sampel baru.
  bool update(SystemState& state);
}
