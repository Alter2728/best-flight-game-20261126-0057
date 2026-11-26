// The instrument panel: flight readouts, mission tracker and lit gauges.
// Gauges are drawn on a small 2D canvas so they read as flown instruments.
import { altitudeFeet, headingDegrees, speedKnots } from './physics.js';
import { nextRing, ringDistance } from './missions.js';
import { wrapAngle } from './math.js';

export function createHud(elements) {
  const gaugeCtx = elements.gauges.getContext('2d');

  function drawAttitude(flight, x, y, r) {
    const ctx = gaugeCtx;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(-flight.roll);
    const pitchPx = flight.pitch * r * 1.4;
    ctx.fillStyle = '#3f7fc4';
    ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 1.5, pitchPx);
    ctx.lineTo(r * 1.5, pitchPx);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, y);
    ctx.lineTo(x - r * 0.15, y);
    ctx.lineTo(x, y + r * 0.14);
    ctx.lineTo(x + r * 0.15, y);
    ctx.lineTo(x + r * 0.55, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawDial(x, y, r, value, max, label, unit) {
    const ctx = gaugeCtx;
    ctx.save();
    ctx.fillStyle = 'rgba(10,18,28,0.92)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.strokeStyle = i % 5 === 0 ? '#ffffff' : 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
      ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.min(1, value / max) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + r * 0.55);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText(unit, x, y + r * 0.78);
    ctx.restore();
  }

  function drawCompass(flight, x, y, r) {
    const ctx = gaugeCtx;
    const hdg = headingDegrees(flight);
    ctx.save();
    ctx.fillStyle = 'rgba(10,18,28,0.92)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.translate(x, y);
    ctx.rotate(-flight.heading);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const points = [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['W', -Math.PI / 2]];
    for (const [label, a] of points) {
      ctx.fillStyle = label === 'N' ? '#ff6b5e' : '#ffffff';
      ctx.fillText(label, Math.sin(a) * r * 0.68, -Math.cos(a) * r * 0.68 + 4);
    }
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.moveTo(x, y - r - 2);
    ctx.lineTo(x - 5, y - r + 7);
    ctx.lineTo(x + 5, y - r + 7);
    ctx.fill();
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(hdg).padStart(3, '0') + '°', x, y + 4);
    ctx.restore();
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  return {
    update(flight, mission, now) {
      elements.alt.textContent = altitudeFeet(flight).toLocaleString('en-US') + ' ft';
      elements.spd.textContent = speedKnots(flight) + ' kt';
      elements.hdg.textContent = String(headingDegrees(flight)).padStart(3, '0') + '°';
      elements.vsi.textContent = (flight.verticalSpeed >= 0 ? '+' : '') + Math.round(flight.verticalSpeed * 196.85) + ' fpm';
      elements.missionName.textContent = mission.def.name;
      elements.score.textContent = 'Score ' + mission.score;
      elements.rings.textContent = 'Rings ' + mission.ringsCleared + '/' + mission.def.rings.length;
      elements.timer.textContent = formatTime(mission.def.timeLimit - mission.elapsed);
      elements.fuelBar.style.width = flight.fuel + '%';
      elements.hullBar.style.width = flight.hull + '%';
      elements.throttleBar.style.width = Math.round(flight.throttle * 100) + '%';

      const ring = nextRing(mission);
      if (ring) {
        const dist = ringDistance(mission, flight);
        const bearing = Math.atan2(ring.x - flight.x, ring.z - flight.z);
        const rel = wrapAngle(bearing - flight.heading);
        elements.guide.style.transform = 'rotate(' + rel + 'rad)';
        elements.guideLabel.textContent = 'Next ring ' + Math.round(dist) + ' m';
      } else {
        elements.guide.style.transform = 'rotate(0rad)';
        elements.guideLabel.textContent = mission.def.landToFinish ? 'Land on the strip' : 'Course clear';
      }

      const showMessage = mission.message && now - mission.messageAt < 2600;
      elements.message.textContent = showMessage ? mission.message : '';
      elements.warning.textContent = flight.stall ? 'STALL — nose down, add power'
        : flight.fuel < 18 ? 'Low fuel' : flight.hull < 35 ? 'Hull critical' : '';

      const ctx = gaugeCtx;
      ctx.clearRect(0, 0, elements.gauges.width, elements.gauges.height);
      drawAttitude(flight, 62, 62, 52);
      drawDial(178, 62, 52, speedKnots(flight), 200, 'SPEED', speedKnots(flight) + ' kt');
      drawDial(294, 62, 52, altitudeFeet(flight) % 1000, 1000, 'ALT x1000', altitudeFeet(flight) + ' ft');
      drawCompass(flight, 410, 62, 52);
    },
  };
}
