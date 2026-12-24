import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { applyLiterals, inventory } from '../i18n/tokens.mjs';
import { mentorIntro, mentorName, mentorMessage, mentorOutcome } from '../../public/workshop/shared/lina-mentor-tone.mjs';

const path = 'public/workshop/shared/lina-mentor-tone.mjs';
const locale = JSON.parse(fs.readFileSync(new URL('../../locales/en/literals/public/workshop/shared/lina-mentor-tone.mjs.json', import.meta.url), 'utf8'));
const source = fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

// Exercise canonical-style examples from every family: these include role
// requirements, target radius, timer windows, explicit negatives, and phases.
const requests = [
  '留在本體外側，讀條前約 5–11 秒按 E 減傷。',
  '按 Q 接手，留中央；分裂後 X 爆發。',
  '需等待 ST 拉到指定地點才能繼續，勿直穿隊友或危險區。',
  '青色標記；V 可切換北向俯視。',
  '大光去 A 北貼邊、大暗去 C 正中央。',
  '距強制移動還有約三秒；先完成親斥站位。',
  '按 E / Esc 收刀並放開移動鍵；不要用右鍵轉角色面向。',
  '黑暗大火焰與黑暗神聖即將到期；按剩餘時間與宏標記處理。',
  '薄冰方向已鎖定，放開移動鍵；不要嘗試轉彎。',
  '直線由 10y 加寬至 20y；等加寬判定完才向中央靠近。',
  '冰晶：不模擬輸出與減傷。',
  'H1 北、H2 中、D4 南，D1–D3 補塔。',
  '牽線先等，別預跑；-${role} & <b>保留原字串</b>。',
  '光塵之劍依序約 ±15°；12y 半徑；X/Y = 2/5。',
  'Do not use knockback immunity. Wait for the 15y knockback.',
  'MT & ST: after 2.25s, move south; never cross the other party.',
  'Return position remains fixed. Do not move while stunned.',
  '<script>not interpreted</script>',
  '',
  '  leading/trailing spaces\n  中央：H2\t保持原文  '
];

test('TC mentor copy is short, varied, and stable for any decision key', () => {
  assert.equal(mentorName, '霜璃娜');
  const six = Array.from({length: 6}, (_, i) => mentorIntro(i));
  assert.equal(new Set(six).size, six.length);
  for (const line of six) {
    assert.ok([...line.replace(/[，。]/g, '')].length <= 8);
    assert.ok(!line.includes('加油'));
  }
  assert.equal(mentorIntro(0), mentorIntro(6));
  assert.equal(mentorIntro(-1), mentorIntro(5));
  for (const key of ['tea-p1-30.5', 'p2:3:donor-ready', 'fru-p3:32', '<img onerror=x>', '角色${role}']) {
    assert.equal(mentorIntro(key), mentorIntro(key));
    assert.ok(six.includes(mentorIntro(key)));
  }
  assert.equal(mentorIntro({}), mentorIntro(0));
});

test('critical instructions remain byte-for-byte exact, including template syntax', () => {
  for (let i=0; i<requests.length; i++) {
    const text = requests[i];
    const message = mentorMessage(text, i);
    assert.equal(message.text, text);
    assert.ok(Object.isFrozen(message));
    assert.equal(message.name, mentorName);
  }
  assert.throws(() => mentorMessage(null), TypeError);
});

test('result captions require a canonical outcome and never replace the reason', () => {
  const fails = Array.from({length: 4}, (_, i) => mentorOutcome('fail', i));
  const passes = Array.from({length: 3}, (_, i) => mentorOutcome('pass', i));
  assert.equal(new Set(fails).size, 4);
  assert.equal(new Set(passes).size, 3);
  assert.ok(fails.every(line => !passes.includes(line)));
  assert.ok(fails.every(line => !/通過|成功|做到了/.test(line)));
  for (const unknown of ['failed', 'success', 'running', 'paused', 'ready', 'cleared', '', false, true, null, {status:'pass'}])
    assert.equal(mentorOutcome(unknown), '');
  for (const text of requests) {
    const reason = { text, code: 'fail', position: [15, -8] };
    assert.ok(fails.includes(mentorOutcome(reason.code, text)));
    assert.deepEqual(reason, { text, code: 'fail', position: [15, -8] });
    assert.equal(mentorMessage(text, text).text, reason.text);
  }
});

test('strict locale inventory covers every new literal and English also preserves the original lesson', async () => {
  const keys = Object.keys(inventory(source, path));
  assert.deepEqual(keys.slice().sort(), Object.keys(locale.translations).sort());
  const result = applyLiterals(source, path, locale);
  assert.equal(result.missing.length, 0);
  // Use exactly the transformed module produced by the literal pipeline.
  const en = await import('data:text/javascript;base64,'+Buffer.from(result.source).toString('base64'));
  assert.equal(en.mentorName, 'Lina');
  assert.equal(new Set(Array.from({length: 6}, (_, i)=>en.mentorIntro(i))).size, 6);
  for (let i=0; i<requests.length; i++) {
    const line = en.mentorIntro(i);
    assert.ok(en.mentorOutcome('fail', i).length > 0);
    assert.ok(en.mentorOutcome('pass', i).length > 0);
    assert.notEqual(en.mentorOutcome('fail', i), en.mentorOutcome('pass', i));
    assert.equal(en.mentorOutcome('ready', i), '');
    assert.ok(line.split(/\s+/).length <= 5);
    assert.equal(en.mentorMessage(requests[i], i).text, requests[i]);
  }
});
