import assert from 'node:assert/strict'
import { test } from 'node:test'
import { browserProblem, LocationError, LOCATION_MESSAGES, locationProblemOf, permissionProblem, pluginProblem } from '../src/utils/locationProblem.ts'
import { setLanguage, tr } from '../src/i18n/index.ts'

test('quyền vị trí: phân biệt còn hỏi lại được với đã bị chặn', () => {
  assert.equal(permissionProblem({ location: 'granted', coarseLocation: 'granted' }), null)
  // Android: chỉ cho vị trí gần đúng vẫn dùng được.
  assert.equal(permissionProblem({ location: 'denied', coarseLocation: 'granted' }), null)
  assert.equal(permissionProblem({ location: 'prompt-with-rationale', coarseLocation: 'prompt-with-rationale' }), 'declined')
  assert.equal(permissionProblem({ location: 'denied', coarseLocation: 'denied' }), 'denied')
})

test('mã lỗi của plugin và trình duyệt', () => {
  assert.equal(pluginProblem({ code: 'OS-PLUG-GLOC-0003', message: 'Location permission request was denied.' }), 'denied')
  assert.equal(pluginProblem({ code: 'OS-PLUG-GLOC-0007', message: 'Location services are not enabled.' }), 'off')
  assert.equal(pluginProblem({ code: 'OS-PLUG-GLOC-0009', message: 'Request to enable location was denied.' }), 'off')
  assert.equal(pluginProblem({ code: 'OS-PLUG-GLOC-0010', message: '' }), 'timeout')
  assert.equal(pluginProblem(null), 'failed')
  assert.deepEqual([1, 2, 3].map(browserProblem), ['denied', 'failed', 'timeout'])
  assert.equal(locationProblemOf(new LocationError('off')), 'off')
  assert.equal(locationProblemOf(new Error('x')), 'failed')
})

test('câu báo lỗi vị trí có bản tiếng Anh', (t) => {
  t.after(() => setLanguage('vi'))
  setLanguage('en')
  for (const text of Object.values(LOCATION_MESSAGES)) assert.notEqual(tr(text), text)
})
