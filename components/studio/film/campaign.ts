// Both renderers use the Performance Run Tee and the corresponding creative
// already featured in the Northpeak sample store.
export const campaign = {
  product: 'Performance Run Tee',
  photo: '/demos/zyberon/runner.webp',
  creative: '/demos/zyberon/run-ad.webp',
};

// A complete typographic ad is available synchronously, even offline. The
// photo can replace it only after a successful load and never exposes a blank.
export function drawCampaign(
  c: CanvasRenderingContext2D,
  width: number,
  height: number,
  creative?: HTMLImageElement,
) {
  c.save();
  c.scale(width / 300, height / 400);
  c.translate(-150, -200);
  if (creative?.naturalWidth && creative.naturalHeight) {
    c.drawImage(creative, 0, 0, 300, 400);
  } else {
    const wash = c.createLinearGradient(0, 32, 194, 400);
    wash.addColorStop(0, '#ff692b');
    wash.addColorStop(1, '#b4310d');
    c.fillStyle = wash;
    c.fillRect(0, 0, 300, 400);
    c.lineWidth = 2;
    c.strokeStyle = '#fff6e387';
    for (let n = 0; n < 7; n++) {
      c.beginPath();
      c.moveTo(398, 79 + n * 15);
      c.bezierCurveTo(174, 142 + n * 18, 193 + n * 19, 393, 44 + n * 24, 451);
      c.stroke();
    }
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#fff8e9';
    c.font = 'bold 16px Arial';
    c.fillText('NORTHPEAK', 21, 38);
    c.font = 'bold 60px Arial';
    c.fillText('TIME TO', 18, 125);
    c.fillText('RUN.', 18, 181);
    c.font = 'bold 21px Arial';
    c.fillText(campaign.product, 21, 229);
    c.fillStyle = '#151613';
    c.fillRect(21, 331, 141, 43);
    c.fillStyle = '#fff9ea';
    c.font = 'bold 17px Arial';
    c.fillText('SHOP NOW', 42, 359);
  }
  c.restore();
}
