// Compatibility for a narrow, associative subset of explicit Boolean
// grouping found in community recipes. Standard Liquid treats parentheses as
// ranges, not Boolean grouping. Removing groups is safe ONLY in expressions
// of exclusively AND or exclusively OR with simple operands/comparisons.
// Mixed logic, filters, ranges, unmatched delimiters and complex expressions
// remain unchanged and fail closed in the ordinary Liquid parser.
const TOKEN=/\s+|"(?:[^"\r\n]*)"|'(?:[^'\r\n]*)'|(?:==|!=|<=|>=|<|>)|\(|\)|-?\d+(?:\.\d+)?|[A-Za-z_][A-Za-z0-9_.-]*/y
const CMP=new Set(['==','!=','<=','>=','<','>','contains'])
const LOGIC=new Set(['and','or'])
function normalizeCondition(source){
  if(!source.includes('(')||source.length>2000)return source
  const tokens=[]
  let offset=0
  while(offset<source.length){
    TOKEN.lastIndex=offset
    const match=TOKEN.exec(source)
    if(!match)return source
    offset=TOKEN.lastIndex
    if(!/^\s+$/.test(match[0]))tokens.push({text:match[0],at:match.index})
    if(tokens.length>180)return source
  }
  let index=0,logic=null,groups=0,invalid=false
  const locations=[]
  const peek=()=>tokens[index]?.text
  const take=()=>tokens[index++]
  function operand(){
    const t=peek()
    if(t===undefined||t==='('||t===')'||CMP.has(t)||LOGIC.has(t)){invalid=true;return}
    if(!/^(?:[A-Za-z_][A-Za-z0-9_.-]*|-?\d+(?:\.\d+)?|"[^"\r\n]*"|'[^'\r\n]*')$/.test(t)){invalid=true;return}
    take()
  }
  function term(depth){
    if(depth>12){invalid=true;return}
    if(peek()==='('){
      groups++;locations.push(take().at)
      expr(depth+1)
      if(peek()!==')'){invalid=true;return}
      locations.push(take().at)
    }else{
      operand()
      if(CMP.has(peek())){take();operand()}
    }
  }
  function expr(depth){
    term(depth)
    while(!invalid&&LOGIC.has(peek())){
      const op=take().text
      if(logic&&logic!==op){invalid=true;return}
      logic=op;term(depth)
    }
  }
  expr(0)
  if(invalid||index!==tokens.length||groups===0)return source
  const chars=source.split('')
  for(const at of locations)chars[at]=' '
  return chars.join('')
}
// No interpretation of raw/comment text. Do not rewrite Liquid code in
// arbitrary strings, dynamic render tags, filters or markup.
export function normalizeBooleanGroups(markup){
  let ignored=null
  return markup.replace(/{%-?[\s\S]*?-?%}/g,tag=>{
    const name=/^{%-?\s*([A-Za-z_]+)\b/.exec(tag)?.[1]
    if(ignored){if(name==='end'+ignored)ignored=null;return tag}
    if(name==='raw'||name==='comment'){ignored=name;return tag}
    if(!['if','elsif','unless'].includes(name))return tag
    const m=/^({%-?\s*(?:if|elsif|unless)\s+)([\s\S]*?)(-?%})$/.exec(tag)
    return m?m[1]+normalizeCondition(m[2])+m[3]:tag
  })
}
