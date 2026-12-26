import test from 'node:test'
import assert from 'node:assert/strict'
import {validateJob, SHAPES} from '../lib/policy.mjs'
import {renderDocument} from '../lib/document.mjs'

const job = (markup,shared='',shape=SHAPES[0]) => validateJob({
  version:1, recipeId:'local', sourceRevision:'b'.repeat(40), strategy:'static',
  theme:'light', ...shape, shared, markup, data:{row:{value:42},hidden:'private'}
})
const render = (...args) => renderDocument(job(...args))
const shared = `{% template card %}{% render 'line', value: item.value %}{% endtemplate %}
{%- template line -%}<b>{{value}}/{{hidden}}</b>{%- endtemplate -%}`
test('nested local templates use explicit arguments in all native variants', async()=>{
  for(const shape of SHAPES) {
    const html=await render('{% render "card",\n item: row %}',shared,shape)
    assert.match(html,/<b>42\/<\/b>/)
    assert.doesNotMatch(html,/private/)
  }
})
test('rejects dynamic and file targets, missing names and duplicate definitions',()=>{
  for(const target of ['var', "'../line'", "'line.html'", "'missing'", "'line' with x", "'line' | append: x"])
    assert.throws(()=>job('{% render '+target+' %}',shared))
  assert.throws(()=>job(shared,shared))
  assert.throws(()=>job("{% render 'line' %}"))
  assert.throws(()=>job('{% template constructor %}x{% endtemplate %}'))
})
test('recursive, excessive and malformed calls fail closed',async()=>{
  for(const markup of [
    "{% template a %}{% render 'b' %}{% endtemplate %}{% template b %}{% render 'a' %}{% endtemplate %}{% render 'a' %}",
    "{% for i in (1..257) %}{% render 'line' %}{% endfor %}",
    "{% liquid\n render row\n%}",
    "{% template x %}unterminated",
    "{% template x %}{% template y %}{% endtemplate %}{% endtemplate %}",
    "{% liquid\n include 'line'\n%}"
  ]) await assert.rejects(async()=>render(markup,shared))
})
test('no registry shared between jobs or executable output via arguments',async()=>{
  const outputs=await Promise.all(['A','B'].map(v=>render("{% render 'q' %}",'{% template q %}<i>'+v+'</i>{% endtemplate %}')))
  assert.match(outputs[0],/<i>A<\/i>/)
  assert.match(outputs[1],/<i>B<\/i>/)
  await assert.rejects(renderDocument({
    ...job("{% render 'line', value: hidden %}",shared), data:{hidden:'<script>'}
  }),e=>e.code==='active_markup')
})
