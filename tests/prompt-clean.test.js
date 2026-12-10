'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { cleanPrompt } = require('../app/js/prompt-clean.js');
test('убирает служебные строки экзамена и оставляет само задание', () => {
  const raw = 'You should spend about 40 minutes on this task.\n\nSome people think that schools should teach practical life skills. To what extent do you agree or disagree?\n\nGive reasons for your answer and include any relevant examples from your own knowledge or experience.\n\nWrite at least 250 words.';
  assert.strictEqual(cleanPrompt(raw), 'Some people think that schools should teach practical life skills. To what extent do you agree or disagree?');
  assert.strictEqual(cleanPrompt('The chart shows sales. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.'), 'The chart shows sales.');
  assert.strictEqual(cleanPrompt('Plain task?'), 'Plain task?');
});
