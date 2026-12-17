# Первым в дом | [имя] • 2D-прототип 0.1
Тестовые векторные облики, экспортированные с прозрачностью. Не финальная рисованная графика. Файлы независимы от движка. cat — обычный кот, ember — пробуждение, traveller — странник, threshold — Первоход. idle / walk / run / jump / swipe / sneak. Строки сверху: вниз, вниз-вправо, вправо, вверх-вправо, вверх, вверх-влево, влево, вниз-влево. Восемь кадров в строке. Опора (128,193) в ячейке 256×256. Тени выводить отдельно. Подгружайте только нужные комбинации, один декодированный лист RGBA весит 16 МиБ в памяти. JSON — описание диапазонов, не TexturePacker. Пример для Phaser 3 (отдельно подключите движок):
```js
// preload
this.load.spritesheet('cat-walk','cat-walk.png',{frameWidth:256,frameHeight:256});
this.load.json('cat-walk-meta','cat-walk.json');
// create
const data=this.cache.json.get('cat-walk-meta');
for(const {key,start,end,frameRate,repeat} of data.animations){
 this.anims.create({key,frames:this.anims.generateFrameNumbers('cat-walk',{start,end}),frameRate,repeat});
}
this.add.sprite(200,220,'cat-walk').setOrigin(data.origin.x,data.origin.y).play('cat-walk-SE');
```
