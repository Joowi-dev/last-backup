import Phaser from 'phaser';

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
    frame.lineStyle(4, 0x00e5ff, 1);
    frame.strokeRect(cx - 260, cy - 90, 520, 180);
    frame.lineStyle(2, 0xff2bd6, 1);
    frame.strokeRect(cx - 244, cy - 74, 488, 148);

    this.add
      .text(cx, cy - 12, 'LAST BACKUP', {
        fontFamily: 'monospace',
        fontSize: '56px',
        color: '#ff2bd6',
        stroke: '#00e5ff',
        strokeThickness: 2,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy + 44, `Phaser ${Phaser.VERSION}`, {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#00e5ff',
      })
      .setOrigin(0.5);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#07061a',
  scale: {
    // Tamaño provisional (el de Phaser por defecto) hasta cerrar D2 en el GDD.
    width: 1024,
    height: 768,
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootCheckScene],
});
