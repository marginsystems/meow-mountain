import { GameMap } from './game-map';
import { Player } from './entities/player';
import { MAX_REPAIR, statues } from './constants';
import { colors } from '@/core/util/color';
import { emit, on } from '@/core/event';
import { MAGIC, SCRATCH, TELEPORT } from '@/core/font';
import { controls } from '@/core/controls';
import { Statue } from './entities/statue';
import { Obelisk } from './entities/obelisk';
import { addTimeEvent } from '@/core/timer';
import { GameEvent } from './event-manifest';
import { repair } from '@/core/audio';
import { Cell } from './types';
import { Spirit } from './entities/spirit';
import { Farm } from './entities/farm';
import { House } from './entities/house';

type ActionType = 'teleport' | 'scratch' | 'repair' | 'sleep';
export type Action = {
  type: ActionType;
  color: string;
  enabled: boolean;
  symbol: string;
};

export class Actions {
  map: GameMap;
  player: Player;
  actions: Action[] = [];
  private readonly templates: Action[];

  constructor(map: GameMap, player: Player) {
    this.map = map;
    this.player = player;
    this.templates = [
      {
        type: 'scratch',
        color: colors.purple4,
        enabled: false,
        symbol: SCRATCH,
      },
      {
        type: 'teleport',
        color: colors.blue2,
        enabled: true,
        symbol: TELEPORT,
      },
      {
        type: 'repair',
        color: colors.green3,
        enabled: true,
        symbol: MAGIC,
      },
      {
        type: 'sleep',
        color: colors.yellow2,
        enabled: true,
        symbol: 'z',
      },
    ];
    this.actions = [this.templates[0]];

    on(GameEvent.ENABLE_SCRATCH, () => {
      this.templates[0].enabled = true;
    });
  }

  update(): void {
    const cellInFront = this.map.getLookingAt();
    if (!cellInFront) return;

    const canTeleport = this.canTeleport(cellInFront);
    const canRestore = this.canRestore(cellInFront);
    const canSleep = this.canSleep(cellInFront);
    const canAttack = this.canAttack(cellInFront);

    this.actions = [
      canAttack ? this.templates[0]
      : canTeleport ? this.templates[1]
      : canRestore ? this.templates[2]
      : canSleep ? this.templates[3]
      : this.templates[0],
    ];

    if (controls.actionJustPressed) {
      switch (true) {
        case canAttack:
          break;
        case canTeleport:
          emit(GameEvent.TELEPORT);
          break;
        case canRestore:
          this.doRestore(cellInFront);
          break;
        case canSleep:
          emit(GameEvent.SLEEP);
          break;
        default:
          break;
      }
    }
  }

  // eslint-disable-next-line class-methods-use-this
  doRestore(cellInFront: Cell) {
    emit(GameEvent.RESTORE);
    const object = cellInFront.content as Statue | Obelisk;
    if (object.repair < MAX_REPAIR) {
      if (object instanceof Statue) {
        object.repair++;
        repair(object.repair);
        emit(GameEvent.ALTAR_STRIKE, { x: object.x, y: object.y, done: object.repair >= MAX_REPAIR });
        if (object.repair >= MAX_REPAIR) {
          addTimeEvent(() => {
            emit(GameEvent.STATUE_RESTORED, { x: object.x, y: object.y, magic: this.map.gameData.maxMagic });
          }, 2000);
        }
      } else if (object instanceof Obelisk) {
        object.attemptRepair();
      }
    }
  }

  // eslint-disable-next-line class-methods-use-this
  private canRestore(cellInFront: Cell): boolean {
    const object = cellInFront.content as Statue | Obelisk;
    const type = object?.type;
    return (type === 'statue' || type === 'obelisk') && object.repair < MAX_REPAIR;
  }

  private canTeleport(cellInFront: Cell) {
    return cellInFront.content instanceof Statue
      && this.player.col != statues.heart.x
      && cellInFront.content.state === Statue.State.REPAIRED;
  }

  // eslint-disable-next-line class-methods-use-this
  private canSleep(cellInFront: Cell) {
    return cellInFront.content instanceof House
      && cellInFront.content.name === 'home';
  }

  // eslint-disable-next-line class-methods-use-this
  private canAttack(cellInFront: Cell) {
    return cellInFront.content instanceof Spirit
      || cellInFront.content instanceof Farm;
  }
}
