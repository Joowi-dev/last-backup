import Phaser from 'phaser';

// Resolución base del juego (GDD §7). Se escala en múltiplos enteros para que el pixel art no se deforme.
const GAME_WIDTH = 640;
const GAME_HEIGHT = 360;

// Escena provisional: solo comprueba que Phaser 4 arranca. Las escenas reales llegan en T0.2.
class BootCheckScene extends Phaser.Scene {
  constructor() {
    super('BootCheck');
  }

  create(): void {
    // Marca de arranque para el test de humo: la escena ya ha ejecutado create().
    this.game.canvas.dataset.ready = 'true';

    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    const frame = this.add.graphics();
    frame.lineStyle(2, 0x00e5ff, 1);
    frame.strokeRect(cx - 150, cy - 50, 300, 100);
    frame.lineStyle(1, 0xff2bd6, 1);
    frame.strokeRect(cx - 142, cy - 42, 284, 84);

    this.add
      .text(cx, cy - 8, 'LAST BACKUP', {
        fontFamily: 'monospace',
        fontSize: '32px',
        color: '#ff2bd6',
        stroke: '#00e5ff',
        strokeThickness: 1,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy + 24, `Phaser ${Phaser.VERSION}`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#00e5ff',
      })
      .setOrigin(0.5);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#07061a',
  pixelArt: true,
  scale: {
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    // FIT con snap y min a la resolución base: escala solo en pasos enteros (x2 = 1280x720, x3 = 1920x1080).
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    snap: { width: GAME_WIDTH, height: GAME_HEIGHT },
    min: { width: GAME_WIDTH, height: GAME_HEIGHT },
  },
  scene: [BootCheckScene],
});
