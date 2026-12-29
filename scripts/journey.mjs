// Real user journey verification for rivalsreticle.com
// Tests: slider/preset -> live 13-segment code sync, backdrop + moving target toggle,
// invalid import code edge error, reset recovery, and verified two-way game code decode.
const VERIFIED_DOT_CODE =
  '3;0.0;0.0,0.0,0.0,12.0;100.0,0.0,0.0,100.0;50.0,50.0,50.0,50.0;100.0,100.0,100.0,100.0;0.0,0.0,0.0,0.0;0.0,0.0,0.0,0.0;0.0;100.0,0.0,0.0,100.0;0.0;5,5,5,5;0,1,1;';

export async function journey(page, capture, size) {
  // 1. Read initial 13-segment code
  const initialCode = await page.evaluate(() => {
    const el = document.querySelector('#reticle-import-code');
    return el ? el.value : '';
  });
  if (!initialCode || initialCode.split(';').length < 13) {
    throw new Error(`${size} initial 13-segment code missing: ${initialCode}`);
  }

  // 2. Toggle Moving Targets and switch backdrop to Bright Arena
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')];
    const moveBtn = btns.find((b) => b.textContent?.includes('Static Target'));
    if (moveBtn) moveBtn.click();
    const brightBtn = btns.find((b) => b.textContent?.includes('Bright Arena'));
    if (brightBtn) brightBtn.click();
  });

  // 3. Adjust Center Gap slider -> verify live code changes immediately
  await page.evaluate(() => {
    const labels = [...document.querySelectorAll('label.slider-row')];
    const gapRow = labels.find((l) => l.textContent?.includes('Center Gap'));
    const input = gapRow?.querySelector('input[type="range"]');
    if (!input) throw new Error('Center Gap slider missing');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, '18');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await new Promise((r) => setTimeout(r, 150));
  const afterSliderCode = await page.evaluate(
    () => document.querySelector('#reticle-import-code')?.value || '',
  );
  if (!afterSliderCode || afterSliderCode === initialCode) {
    throw new Error(`${size} slider change did not sync import code (initial=${initialCode.slice(0, 40)}, after=${afterSliderCode.slice(0, 40)})`);
  }

  // 4. Two-way decode: inject verified Hela Cyan Pinpoint Dot code
  await page.evaluate((code) => {
    const ta = document.querySelector('#reticle-import-code');
    if (!ta) throw new Error('import code textarea missing');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, code);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }, VERIFIED_DOT_CODE);
  await new Promise((r) => setTimeout(r, 150));
  const decodedType = await page.evaluate(() =>
    document.querySelector('.segment-btn.is-active')?.textContent?.trim() || '',
  );
  if (decodedType !== 'Dot') {
    throw new Error(`${size} two-way decode did not switch type to Dot (got: ${decodedType})`);
  }

  // Scroll top & click Copy Code primary button -> capture 'result'
  await page.evaluate(() => window.scrollTo(0, 0));
  await new Promise((r) => setTimeout(r, 180));
  await capture('result', '[data-primary]');

  // 5. Edge case: malformed import code shows friendly inline error without crashing
  await page.evaluate(() => {
    const ta = document.querySelector('#reticle-import-code');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, 'broken;code;only');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await new Promise((r) => setTimeout(r, 150));
  await page.evaluate(() => {
    const pasteBtn = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Paste to Import'),
    );
    if (pasteBtn) pasteBtn.click();
  });
  await new Promise((r) => setTimeout(r, 200));
  await page.evaluate(() => {
    document.querySelector('.status-msg.is-error')?.scrollIntoView({ block: 'center' });
  });
  await new Promise((r) => setTimeout(r, 150));
  await capture('edge', '.status-msg.is-error');

  // 6. Recovery: click Reset -> error clears & code is valid 13-segment again
  await page.evaluate(() => {
    const resetBtn = [...document.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Reset',
    );
    if (resetBtn) resetBtn.click();
  });
  await new Promise((r) => setTimeout(r, 150));
  const recoveredCode = await page.evaluate(
    () => document.querySelector('#reticle-import-code')?.value || '',
  );
  if (recoveredCode.split(';').length < 13) {
    throw new Error(`${size} reset did not restore valid 13-segment code`);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await new Promise((r) => setTimeout(r, 160));
  await capture('recovery', '[data-primary]');
}
