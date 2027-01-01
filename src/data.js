// Сгенерировано tools/build-data.mjs из config/game.json и config/pieces/*.json.
export const GAME_CONFIG = {
  "mode": "editor_pieces",
  "field": {
    "cols": 10,
    "rows": 20,
    "cell_size": 46
  },
  "movement": {
    "fall_speed": 1,
    "horizontal_repeat_delay": 0.18,
    "horizontal_repeat_interval": 0.07,
    "lock_delay": 0.6,
    "rotation_step_deg": 90,
    "contact_tolerance": 0.15,
    "soft_drop_multiplier": 8,
    "require_normal": false
  },
  "match": {
    "policy": "all",
    "on_match": "remove_pair",
    "score": 100
  },
  "scoring": {
    "group_bonus_per_extra": 0.25,
    "group_multiplier_max": 3,
    "chain_bonus_per_step": 0.5,
    "chain_multiplier_max": 3
  },
  "speed_curve": {
    "speed_per_level": 0.12,
    "max_speed": 3,
    "networks_per_level": 2
  },
  "goals": [
    {
      "id": "large_group",
      "type": "max_removed_group",
      "target": 5,
      "title": "Собери сеть из 5 фигур",
      "title_en": "Build a network of 5 pieces",
      "bonus": 250
    },
    {
      "id": "networks",
      "type": "networks_removed",
      "target": 5,
      "title": "Убери 5 сетей",
      "title_en": "Clear 5 networks",
      "bonus": 250
    },
    {
      "id": "chain",
      "type": "chains_count",
      "target": 1,
      "title": "Запусти цепную реакцию",
      "title_en": "Trigger a chain reaction",
      "bonus": 250
    }
  ],
  "adaptive_bag": {
    "adaptive_chance": 0.25,
    "chance_per_level": 0.05,
    "max_chance": 0.6,
    "useful_weight": 1.6,
    "max_same_color_streak": 2,
    "color_window": 10,
    "max_red_in_window": 3
  },
  "random_connectors": {
    "min": 2,
    "max": 3
  },
  "wall_to_wall": {
    "left_type": "plug",
    "right_type": "socket"
  },
  "pieces_dir": "res://config/pieces"
};

export const PIECES = [
  {
    "id": "I",
    "type": "I",
    "color": "#4fc3f7",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        3,
        0
      ]
    ],
    "connectors": [
      {
        "id": "c8",
        "cell": 1,
        "offset": [
          0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          0.70710676908493,
          0.70710676908493
        ]
      },
      {
        "id": "c9",
        "cell": 0,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          -0.70710676908493,
          -0.70710676908493
        ]
      },
      {
        "id": "c10",
        "cell": 1,
        "offset": [
          0.5,
          -0.5
        ],
        "type": "plug",
        "normal": [
          0.70710676908493,
          -0.70710676908493
        ]
      }
    ]
  },
  {
    "id": "I_orange",
    "type": "I",
    "color": "#ffb74d",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        3,
        0
      ]
    ],
    "connectors": [
      {
        "id": "c7",
        "cell": 1,
        "offset": [
          0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      },
      {
        "id": "c8",
        "cell": 2,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      },
      {
        "id": "c9",
        "cell": 0,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      }
    ]
  },
  {
    "id": "I_pink",
    "type": "I",
    "color": "#f06292",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        3,
        0
      ]
    ],
    "connectors": [
      {
        "id": "c8",
        "cell": 2,
        "offset": [
          -0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      },
      {
        "id": "c9",
        "cell": 0,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "plug",
        "normal": [
          -1,
          0
        ]
      },
      {
        "id": "c10",
        "cell": 1,
        "offset": [
          0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      }
    ]
  },
  {
    "id": "I_red",
    "type": "I",
    "color": "#e53935",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        3,
        0
      ]
    ],
    "connectors": [
      {
        "id": "c1",
        "cell": 1,
        "offset": [
          0.5,
          -0.5
        ],
        "type": "plug",
        "normal": [
          1,
          0
        ]
      }
    ]
  },
  {
    "id": "L",
    "type": "L",
    "color": "#ffb74d",
    "cells": [
      [
        2,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ],
      [
        2,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c4",
        "cell": 0,
        "offset": [
          -0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      },
      {
        "id": "c5",
        "cell": 1,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      },
      {
        "id": "c6",
        "cell": 3,
        "offset": [
          0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      }
    ]
  },
  {
    "id": "L_blue",
    "type": "L",
    "color": "#4fc3f7",
    "cells": [
      [
        2,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ],
      [
        2,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c4",
        "cell": 3,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "plug",
        "normal": [
          -1,
          0
        ]
      },
      {
        "id": "c5",
        "cell": 3,
        "offset": [
          0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      },
      {
        "id": "c6",
        "cell": 1,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      }
    ]
  },
  {
    "id": "L_pink",
    "type": "L",
    "color": "#f06292",
    "cells": [
      [
        2,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ],
      [
        2,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c1",
        "cell": 0,
        "offset": [
          -0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      },
      {
        "id": "c2",
        "cell": 3,
        "offset": [
          0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      },
      {
        "id": "c3",
        "cell": 1,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "plug",
        "normal": [
          -1,
          0
        ]
      }
    ]
  },
  {
    "id": "L_red",
    "type": "L",
    "color": "#e53935",
    "cells": [
      [
        2,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ],
      [
        2,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c1",
        "cell": 3,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "plug",
        "normal": [
          -0.70710676908493,
          -0.70710676908493
        ]
      }
    ]
  },
  {
    "id": "O",
    "type": "O",
    "color": "#4fc3f7",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c5",
        "cell": 0,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      },
      {
        "id": "c6",
        "cell": 1,
        "offset": [
          0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      }
    ]
  },
  {
    "id": "O_orange",
    "type": "O",
    "color": "#ffb74d",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c4",
        "cell": 1,
        "offset": [
          0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      },
      {
        "id": "c5",
        "cell": 0,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      }
    ]
  },
  {
    "id": "O_pink",
    "type": "O",
    "color": "#f06292",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c2",
        "cell": 1,
        "offset": [
          0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      },
      {
        "id": "c3",
        "cell": 0,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "plug",
        "normal": [
          -1,
          0
        ]
      }
    ]
  },
  {
    "id": "O_red",
    "type": "O",
    "color": "#e53935",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ]
    ],
    "connectors": []
  },
  {
    "id": "S",
    "type": "S",
    "color": "#4fc3f7",
    "cells": [
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c4",
        "cell": 3,
        "offset": [
          0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          0.70710676908493,
          0.70710676908493
        ]
      },
      {
        "id": "c5",
        "cell": 2,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          -0.70710676908493,
          -0.70710676908493
        ]
      },
      {
        "id": "c6",
        "cell": 3,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "plug",
        "normal": [
          -0.70710676908493,
          -0.70710676908493
        ]
      }
    ]
  },
  {
    "id": "S_orange",
    "type": "S",
    "color": "#ffb74d",
    "cells": [
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c6",
        "cell": 3,
        "offset": [
          0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      },
      {
        "id": "c7",
        "cell": 2,
        "offset": [
          0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      },
      {
        "id": "c8",
        "cell": 2,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      }
    ]
  },
  {
    "id": "S_pink",
    "type": "S",
    "color": "#f06292",
    "cells": [
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c5",
        "cell": 3,
        "offset": [
          0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          1,
          0
        ]
      },
      {
        "id": "c6",
        "cell": 2,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "plug",
        "normal": [
          -1,
          0
        ]
      },
      {
        "id": "c7",
        "cell": 3,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          -1,
          0
        ]
      }
    ]
  },
  {
    "id": "S_red",
    "type": "S",
    "color": "#e53935",
    "cells": [
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        0,
        1
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c1",
        "cell": 3,
        "offset": [
          -0.5,
          -0.5
        ],
        "type": "plug",
        "normal": [
          -0.70710676908493,
          -0.70710676908493
        ]
      }
    ]
  },
  {
    "id": "T",
    "type": "T",
    "color": "#4fc3f7",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c1",
        "cell": 0,
        "offset": [
          -0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          -0.70710676908493,
          0.70710676908493
        ]
      },
      {
        "id": "c2",
        "cell": 2,
        "offset": [
          0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          0.70710676908493,
          -0.70710676908493
        ]
      },
      {
        "id": "c3",
        "cell": 2,
        "offset": [
          0.5,
          0.5
        ],
        "type": "plug",
        "normal": [
          0.70710676908493,
          0.70710676908493
        ]
      }
    ]
  },
  {
    "id": "T_orange",
    "type": "T",
    "color": "#ffb74d",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c3",
        "cell": 2,
        "offset": [
          0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          0.70710676908493,
          0.70710676908493
        ]
      },
      {
        "id": "c4",
        "cell": 2,
        "offset": [
          0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          0.70710676908493,
          -0.70710676908493
        ]
      },
      {
        "id": "c5",
        "cell": 0,
        "offset": [
          -0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          -0.70710676908493,
          0.70710676908493
        ]
      }
    ]
  },
  {
    "id": "T_pink",
    "type": "T",
    "color": "#f06292",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c3",
        "cell": 0,
        "offset": [
          -0.5,
          0.5
        ],
        "type": "plug",
        "normal": [
          -0.70710676908493,
          0.70710676908493
        ]
      },
      {
        "id": "c4",
        "cell": 2,
        "offset": [
          0.5,
          -0.5
        ],
        "type": "socket",
        "normal": [
          0.70710676908493,
          -0.70710676908493
        ]
      },
      {
        "id": "c5",
        "cell": 2,
        "offset": [
          0.5,
          0.5
        ],
        "type": "socket",
        "normal": [
          0.70710676908493,
          0.70710676908493
        ]
      }
    ]
  },
  {
    "id": "T_red",
    "type": "T",
    "color": "#e53935",
    "cells": [
      [
        0,
        0
      ],
      [
        1,
        0
      ],
      [
        2,
        0
      ],
      [
        1,
        1
      ]
    ],
    "connectors": [
      {
        "id": "c1",
        "cell": 2,
        "offset": [
          0.5,
          0.5
        ],
        "type": "plug",
        "normal": [
          0.70710676908493,
          0.70710676908493
        ]
      }
    ]
  }
];
