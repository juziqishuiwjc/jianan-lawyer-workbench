/* ============================================================
 *  委托手续生成引擎（浏览器 / Node 通用）
 *  依赖全局变量：PizZip、Docxtemplater（vendor 目录）
 *  逻辑：读取 docx 模版 -> 预处理 XML（裸 token 包上 { } 定界符、
 *        关系括号包条件段）-> docxtemplater 渲染 -> 输出 docx 二进制
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GenEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 模版里出现的全部占位符 token（与 server.ps1 / index.html CFG 对应）
  var TOKENS = [
    'WT_YY', 'WT_NO', 'WT_CRT', 'WT_OPS', 'WT_CLT', 'WT_CSE', 'WT_LS',
    'WT_PRC', 'WT_PRC2', 'WT_POW', 'WT_PTY', 'WT_DLN', 'WT_TEL', 'WT_FUP',
    'WT_FLW', 'WT_POL', 'WT_REL', 'WT_SUS', 'WT_CDLN', 'WT_FIN', 'WT_FPR',
    'WT_FTR', 'WT_SPX', 'WT_SDT', 'WT_CHG',
    '__SPECIAL_SLASH__',
    'regDate', 'regNo', 'regCause', 'regClient', 'regTel', 'regOpp',
    'regOrg', 'regStage', 'regTarget', 'regFee', 'regRisk', 'regDept',
    'regSrc', 'regMain', 'regCo', 'regAux', 'regNote'
  ];

  // 值为 null（开关关闭）时的占位输出：三阶段收费保留"元"前的空位，其余留空
  var NULL_TEXT = {
    WT_FIN: '    ', WT_FPR: '    ', WT_FTR: '    '
  };

  /* XML 预处理：把裸 token 变成 docxtemplater 定界形式 */
  function preprocessXml(xml) {
    var out = xml;
    // 「与嫌疑人关系」整块括号包成条件段：开关关闭时连同括号一起省略
    out = out.replace(/（与犯罪嫌疑人关系：WT_REL）/g,
      '{#hasRel}（与犯罪嫌疑人关系：{WT_REL}）{/hasRel}');
    // 普通 token：仅替换尚未包在 { } 里的裸 token
    TOKENS.forEach(function (tk) {
      var bare = new RegExp('(^|[^{\\w])' + tk + '([}\\s<]|$)', 'g');
      out = out.replace(bare, '$1{' + tk + '}$2');
      // token 紧贴中文/其他字符的形态（如 民代字第WT_NO号）
      out = out.replace(new RegExp('(?![^{]*\\})\\b' + tk + '(?![\\w}])', 'g'),
        '{' + tk + '}');
    });
    // 清理第一步可能产生的重复包裹
    out = out.replace(/\{\{(WT_[A-Z0-9]+|__[A-Z_]+__|reg[A-Za-z]+)\}\}/g, '{$1}');
    return out;
  }

  /* 渲染一个模版
   * tplArrayBuf: docx 文件的 ArrayBuffer / Buffer
   * data:        键为 token 名的取值对象（null = 不添加）
   * 返回:        Uint8Array（生成的 docx 二进制） */
  function renderDoc(tplArrayBuf, data) {
    var zip = new PizZip(tplArrayBuf);
    // 对 zip 内所有 xml 部件做预处理（正文/页眉/页脚全覆盖）
    Object.keys(zip.files).forEach(function (name) {
      if (/\.xml$/.test(name)) {
        try {
          var txt = zip.file(name).asText();
          var done = preprocessXml(txt);
          if (done !== txt) zip.file(name, done);
        } catch (e) { /* 非文本部件跳过 */ }
      }
    });
    var DT = (typeof Docxtemplater !== 'undefined') ? Docxtemplater
           : (typeof docxtemplater !== 'undefined') ? docxtemplater : null;
    var full = {};
    TOKENS.forEach(function (tk) { full[tk] = ''; });
    Object.keys(data).forEach(function (k) { full[k] = data[k]; });
    // 条件段标志：「与嫌疑人关系」有值才渲染括号块
    full.hasRel = !!(full.WT_REL && String(full.WT_REL).trim());
    var doc = new DT(zip, {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter: function (part) {
        return (part.value && NULL_TEXT[part.value]) || '';
      }
    });
    try {
      doc.render(full);
    } catch (e) {
      var msg = '模版渲染失败';
      if (e && e.properties && e.properties.errors) {
        msg = e.properties.errors.map(function (er) {
          return (er.properties && er.properties.explanation) || er.message;
        }).join('\n');
      } else if (e && e.message) { msg = e.message; }
      throw new Error(msg);
    }
    return doc.getZip().generate({ type: 'uint8array', compression: 'DEFLATE' });
  }

  /* 把多份生成结果打包成一个 zip（浏览器 type=blob / node type=nodebuffer） */
  function packZip(files, type) {
    var z = new PizZip();
    files.forEach(function (f) { z.file(f.name, f.data); });
    return z.generate({ type: type || 'blob', compression: 'DEFLATE' });
  }

  return { TOKENS: TOKENS, preprocessXml: preprocessXml, renderDoc: renderDoc, packZip: packZip, NULL_TEXT: NULL_TEXT };
});
