/**
 * ============================================================
 * 吉安律师工作台 · 公开通讯录数据（可开源）
 * 只收录公开可查的信息：法院地址、看守所 / 监狱等羁押场所公开信息。
 * 法官座机、律师手机号等敏感数据一律放 contacts-private.js（不入公开仓库）。
 *
 * 字段说明：
 *   type: court(法院) judge(法官) detention(看守所) prison(监狱)
 *         lawyer(律师) forensic(司法鉴定) notary(公证处)
 *   name: 单位 / 姓名
 *   area: 所在区县（便于筛选）
 *   addr: 地址（不确定的标「待核实」，不要凭印象乱写）
 *   phone: 座机（不确定就留空，由群内通讯录补全）
 *   note: 备注
 *
 * 数据来源：官方公告 / 百科 / 律协公开信息，2026-12-03 首次录入。
 * 各法院立案庭电话、法官座机待群内通讯录文件补全（入 contacts-private.js）。
 * ============================================================
 */
window.CONTACTS_PUBLIC = [
  /* ---------- 法院 ---------- */
  { type: "court", name: "吉安市中级人民法院", area: "吉州区", addr: "吉安市吉州区（地址待核实，可先导航至吉州大道院本部）", phone: "", note: "官网 jazy.jxfy.gov.cn" },
  { type: "court", name: "吉州区人民法院", area: "吉州区", addr: "吉安市吉州区吉福路50号", phone: "", note: "" },
  { type: "court", name: "青原区人民法院", area: "青原区", addr: "吉安市青原区青原大道420号", phone: "0796-8186296", note: "" },
  { type: "court", name: "吉安县人民法院", area: "吉安县", addr: "吉安县城（地址待核实）", phone: "", note: "" },
  { type: "court", name: "井冈山市人民法院", area: "井冈山市", addr: "井冈山市八角楼路1号", phone: "", note: "" },
  { type: "court", name: "永新县人民法院", area: "永新县", addr: "永新县湘赣大道404号", phone: "", note: "" },
  { type: "court", name: "安福县人民法院", area: "安福县", addr: "安福县泸水河大道", phone: "", note: "" },
  { type: "court", name: "泰和县人民法院", area: "泰和县", addr: "泰和县澄江镇龙江新区祥和大道8号", phone: "", note: "" },
  { type: "court", name: "万安县人民法院", area: "万安县", addr: "万安县五云路145号", phone: "", note: "" },
  { type: "court", name: "遂川县人民法院", area: "遂川县", addr: "遂川县吉安大道中段", phone: "", note: "" },
  { type: "court", name: "永丰县人民法院", area: "永丰县", addr: "永丰县环城西路", phone: "", note: "" },
  { type: "court", name: "新干县人民法院", area: "新干县", addr: "新干县城南新区善政二路西段", phone: "", note: "" },
  { type: "court", name: "峡江县人民法院", area: "峡江县", addr: "峡江县城（地址待核实）", phone: "", note: "" },

  /* ---------- 看守所 ---------- */
  { type: "detention", name: "吉安市看守所", area: "吉安市", addr: "吉州区方向（具体地址待核实，导航「吉安市看守所」）", phone: "", note: "会见请提前预约并带齐三证" },
  { type: "detention", name: "永新县看守所", area: "永新县", addr: "永新县城郊（地址待核实）", phone: "", note: "" },
  { type: "detention", name: "安福县看守所", area: "安福县", addr: "安福县城郊（地址待核实）", phone: "", note: "" },
  { type: "detention", name: "泰和县看守所", area: "泰和县", addr: "（待核实）", phone: "", note: "" },
  { type: "detention", name: "遂川县看守所", area: "遂川县", addr: "（待核实）", phone: "", note: "" },
  { type: "detention", name: "吉安县看守所", area: "吉安县", addr: "（待核实）", phone: "", note: "" },

  /* ---------- 监狱 ---------- */
  { type: "prison", name: "江西省吉安监狱", area: "吉安市", addr: "（地址待核实）", phone: "", note: "亲属会见一般每月一次，需预约；律师会见凭执业证 + 委托手续" },

  /* ---------- 司法鉴定机构（种子数据待补全，可参照吉安市司法局「法治公益地图」录入） ---------- */
  { type: "forensic", name: "（示例）吉安某司法鉴定中心", area: "吉州区", addr: "这是一条示例数据，请替换为真实机构", phone: "", note: "示例——正式数据将按司法局公示名录录入" },

  /* ---------- 公证处（种子数据待补全） ---------- */
  { type: "notary", name: "（示例）吉安市某公证处", area: "吉州区", addr: "这是一条示例数据，请替换为真实机构", phone: "", note: "示例——正式数据将按司法局公示名录录入" }
];
