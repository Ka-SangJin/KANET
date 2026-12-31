export function advanceOfficeClock(
  gameTime,dt,processDailySalary,drawHUD
){
  gameTime.elapsed += dt;

  if (gameTime.elapsed >= gameTime.speed) {
    gameTime.elapsed -= gameTime.speed;

    gameTime.minute++;

    if (gameTime.minute >= 60) {
      gameTime.minute = 0;
      gameTime.hour++;
    }

    if (gameTime.hour >= 24) {
      gameTime.hour = 0;
      gameTime.day++;
    }

    processDailySalary();
    drawHUD();
  }
}
