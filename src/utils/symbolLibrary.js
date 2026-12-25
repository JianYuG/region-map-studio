/**
 * 图标样式库（SVG 矢量符号，48×48 viewBox，统一使用 __C__ 主色 / __S__ 描边色占位）
 * 分类参考制图符号惯例与项目需求；可直接在绘制页签拖动到地图，也可点击后放置。
 */

export const ICON_CATEGORIES = [
  '中心符号', '环绕圆形', '环绕箭头',
  '横向符号', '顶点箭头', '复合箭头',
  '指南针', '树木符号', '手绘要素',
  '人物符号', '位置标注', '毛笔画',
  '其他符号', '建筑', '物品',
  '户外', '自定义',
]

export const DEFAULT_SYMBOL_COLOR = '#ff4d2e'
export const DEFAULT_SYMBOL_SIZE = 16
export const ICON_DRAG_MIME = 'application/x-region-map-icon'

const F = '__C__'
const S = '__S__'
const p = (d, fill = 'none', stroke = F, sw = 3) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`
const c = (cx, cy, r, fill = 'none', stroke = F, sw = 3) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`
const poly = (pts, fill = 'none', stroke = F, sw = 3) =>
  `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`

/** 每个分类至少 6 个预设，顶点箭头重点还原截图中的密集箭头样式 */
const RAW = {
  中心符号: [
    ['center-dot', '中心圆点', p('M24 24 L24.01 24', 'none', F, 0) + c(24, 24, 6, F, 'none', 0)],
    ['center-cross', '中心十字', p('M24 10 V38 M10 24 H38', 'none', F, 3.5)],
    ['center-target', '中心靶心', c(24, 24, 14, 'none', F, 3) + c(24, 24, 4, F, 'none', 0)],
    ['center-star', '中心星形', poly('24,8 28,20 41,20 30,28 34,40 24,33 14,40 18,28 7,20 20,20', F, S, 1.5)],
    ['center-diamond', '中心菱形', poly('24,9 39,24 24,39 9,24', F, S, 1.5)],
    ['center-square', '中心方块', `<rect x="12" y="12" width="24" height="24" rx="3" fill="${F}" stroke="${S}" stroke-width="1.5"/>`],
    ['center-triangle', '中心三角', poly('24,10 39,37 9,37', F, S, 1.5)],
    ['center-double', '中心双环', c(24, 24, 15, 'none', F, 3) + c(24, 24, 8, 'none', F, 2.5) + c(24, 24, 2.5, F, 'none', 0)],
  ],
  环绕圆形: [
    ['ring-single', '单圆环', c(24, 24, 15, 'none', F, 4)],
    ['ring-double', '双圆环', c(24, 24, 17, 'none', F, 3) + c(24, 24, 9, 'none', F, 2.5)],
    ['ring-dashed', '虚线圆环', c(24, 24, 15, 'none', F, 3.5).replace('<circle', '<circle stroke-dasharray="5 4"')],
    ['ring-half', '半圆环', p('M9 24 A15 15 0 0 1 39 24', 'none', F, 4)],
    ['ring-sector', '扇形环', p('M24 24 L24 7 A17 17 0 0 1 41 24 Z', F, S, 1.5)],
    ['ring-gear', '齿轮环', c(24, 24, 12, 'none', F, 3.5) + p('M24 4 V10 M24 38 V44 M4 24 H10 M38 24 H44 M10 10 L14 14 M34 34 L38 38 M38 10 L34 14 M14 34 L10 38', 'none', F, 3)],
    ['ring-halo', '光晕环', c(24, 24, 17, 'none', F, 1.5) + c(24, 24, 11, 'none', F, 3.5)],
    ['ring-split', '分段圆环', p('M24 7 A17 17 0 0 1 41 24 M24 41 A17 17 0 0 1 7 24', 'none', F, 4)],
  ],
  环绕箭头: [
    ['around-cw', '顺时针环箭', p('M12 24 A12 12 0 1 1 24 36', 'none', F, 3.5) + poly('20,32 28,32 24,41', F, 'none', 0)],
    ['around-ccw', '逆时针环箭', p('M36 24 A12 12 0 1 0 24 36', 'none', F, 3.5) + poly('20,32 28,32 24,41', F, 'none', 0)],
    ['around-both', '双向环箭', p('M10 24 A14 14 0 0 1 38 24 M38 24 A14 14 0 0 1 10 24', 'none', F, 3) + poly('34,18 42,24 34,30', F, 'none', 0) + poly('14,18 6,24 14,30', F, 'none', 0)],
    ['around-triple', '三段环箭', p('M24 6 A18 18 0 0 1 40 16 M44 28 A18 18 0 0 1 32 42 M16 42 A18 18 0 0 1 4 28', 'none', F, 3.5) + poly('36,10 44,15 35,19', F, 'none', 0) + poly('35,38 31,46 28,37', F, 'none', 0) + poly('10,38 3,32 12,29', F, 'none', 0)],
    ['around-out', '外扩箭头', p('M24 30 V10 M24 30 L10 16 M24 30 L38 16', 'none', F, 3.5) + poly('19,13 24,5 29,13', F, 'none', 0) + poly('6,15 13,13 11,20', F, 'none', 0) + poly('42,15 35,13 37,20', F, 'none', 0)],
    ['around-in', '内聚箭头', p('M10 10 L22 22 M38 10 L26 22 M24 42 V26', 'none', F, 3.5) + poly('19,19 26,26 24,17', F, 'none', 0) + poly('22,29 26,26 25,35', F, 'none', 0)],
    ['around-orbit', '环绕轨道', c(24, 24, 5, F, 'none', 0) + p('M6 32 C2 14 18 4 30 8 C42 12 46 28 36 38', 'none', F, 3) + poly('32,34 41,41 33,43', F, 'none', 0)],
  ],
  横向符号: [
    ['horiz-bar', '横杠', `<rect x="6" y="20" width="36" height="8" rx="3" fill="${F}"/>`],
    ['horiz-double', '双横杠', p('M6 17 H42 M6 31 H42', 'none', F, 4)],
    ['horiz-arrow', '横向箭头', p('M6 24 H38', 'none', F, 4) + poly('34,15 45,24 34,33', F, 'none', 0)],
    ['horiz-wave', '横向波浪', p('M5 24 Q11 14 17 24 T29 24 T43 24', 'none', F, 3.5)],
    ['horiz-dashed', '横向虚线', p('M6 24 H14 M20 24 H28 M34 24 H42', 'none', F, 4)],
    ['horiz-diamond', '横向菱形带', poly('24,16 34,24 24,32 14,24', F, S, 1.5) + p('M4 24 H12 M36 24 H44', 'none', F, 3)],
    ['horiz-tri', '横向三角带', poly('24,14 38,34 10,34', F, S, 1.5) + p('M4 24 H9 M39 24 H44', 'none', F, 3)],
    ['horiz-steps', '横向阶梯', p('M5 36 H14 V28 H24 V20 H34 V12 H43', 'none', F, 3.5)],
  ],
  顶点箭头: [
    ['apex-01', '细尖角', p('M6 40 L24 8 L42 40', 'none', F, 3)],
    ['apex-02', '粗尖角', p('M6 40 L24 8 L42 40', 'none', F, 6)],
    ['apex-03', '折线尖角', p('M6 40 L24 10 L42 40 M14 40 L24 26 L34 40', 'none', F, 3)],
    ['apex-04', '平缓弧尖', p('M5 38 Q24 10 43 38', 'none', F, 4)],
    ['apex-05', '低拱弧', p('M5 36 Q24 22 43 36', 'none', F, 4)],
    ['apex-06', '极浅弧', p('M5 32 Q24 26 43 32', 'none', F, 4)],
    ['apex-07', '带柄实心箭', poly('24,6 40,26 30,26 30,42 18,42 18,26 8,26', F, S, 1)],
    ['apex-08', '宽柄箭', poly('24,7 43,27 32,27 32,41 16,41 16,27 5,27', F, S, 1)],
    ['apex-09', '宽肩箭', poly('24,8 44,30 32,30 32,40 16,40 16,30 4,30', F, S, 1)],
    ['apex-10', '半实心折角', poly('5,38 24,10 43,38 24,28', F, S, 1)],
    ['apex-11', '双层折角', p('M7 38 L24 12 L41 38 M14 38 L24 25 L34 38', 'none', F, 3)],
    ['apex-12', '小三角尖', poly('24,16 38,38 10,38', F, S, 1)],
    ['apex-13', '空心三角', poly('24,10 42,40 6,40', 'none', F, 3.5)],
    ['apex-14', '实心三角', poly('24,10 42,40 6,40', F, S, 1)],
    ['apex-15', '宽扁三角', poly('24,18 45,40 3,40', F, S, 1)],
    ['apex-16', '燕尾箭簇', poly('24,8 41,38 24,31 7,38', F, S, 1)],
    ['apex-17', '窄燕尾簇', poly('24,6 38,34 24,27 10,34', F, S, 1)],
    ['apex-18', '扁实心三角', poly('24,22 45,42 3,42', F, S, 1)],
    ['apex-19', '短柄箭', poly('24,12 36,26 29,26 29,40 19,40 19,26 12,26', F, S, 1)],
    ['apex-20', '扁宽箭', poly('24,18 44,30 32,30 32,40 16,40 16,30 4,30', F, S, 1)],
    ['apex-21', '空心燕尾', poly('24,10 40,38 24,30 8,38', 'none', F, 3.5)],
    ['apex-22', '空心扁三角', poly('24,20 43,40 5,40', 'none', F, 3.5)],
    ['apex-23', '水滴尖', p('M24 8 C34 20 40 27 40 33 A16 16 0 0 1 8 33 C8 27 14 20 24 8 Z', F, S, 1)],
    ['apex-24', '半圆拱', p('M6 38 A18 18 0 0 1 42 38 Z', F, S, 1)],
    ['apex-25', '空心半圆', p('M6 38 A18 18 0 0 1 42 38', 'none', F, 4)],
    ['apex-26', '三叉尖', p('M24 8 L40 38 M24 8 L24 38 M24 8 L8 38', 'none', F, 3.5)],
    ['apex-27', '双尖角', p('M8 40 L24 12 L40 40 M16 40 L24 28 L32 40', 'none', F, 3)],
    ['apex-28', '三线尖', p('M24 8 L42 40 M24 8 L24 40 M24 8 L6 40', 'none', F, 3)],
    ['apex-29', '尖角横杠', p('M24 8 L40 34 L8 34 Z M8 41 L40 41', 'none', F, 3.5)],
    ['apex-30', '迷你尖角', p('M16 36 L24 20 L32 36', 'none', F, 5)],
    ['apex-31', '弧底三角', p('M6 38 Q24 20 42 38 L24 30 Z', F, S, 1)],
    ['apex-32', '羽状箭', p('M24 8 V40 M24 8 L38 24 M24 8 L10 24 M24 20 L35 34 M24 20 L13 34', 'none', F, 2.8)],
  ],
  复合箭头: [
    ['combo-double', '双头箭', poly('20,6 34,20 26,20 26,42 34,42 20,36 6,42 14,42 14,20 6,20', F, S, 1)],
    ['combo-arrow-dot', '箭心圆', p('M24 6 L40 34 L8 34 Z', 'none', F, 3) + c(24, 24, 4, F, 'none', 0)],
    ['combo-arrow-star', '箭心星', poly('24,6 41,38 7,38', F, S, 1) + poly('24,18 26,24 32,24 27,28 29,34 24,30 19,34 21,28 16,24 22,24', S, 'none', 0)],
    ['combo-fork', '分叉箭头', p('M24 42 V24 M24 24 L10 10 M24 24 L38 10', 'none', F, 3.5) + poly('5,13 13,6 14,15', F, 'none', 0) + poly('43,13 34,6 34,15', F, 'none', 0)],
    ['combo-turn', '折返箭头', p('M10 40 V20 Q10 12 18 12 H34', 'none', F, 3.5) + poly('30,6 42,12 30,18', F, 'none', 0)],
    ['combo-split', '一分为二', p('M24 42 V28 M24 28 L12 14 M24 28 L36 14', 'none', F, 3.5) + poly('8,18 12,7 17,18', F, 'none', 0) + poly('31,18 36,7 40,18', F, 'none', 0)],
    ['combo-shield', '盾形箭', p('M24 6 L40 14 V28 Q40 38 24 43 Q8 38 8 28 V14 Z', 'none', F, 3) + poly('24,15 32,30 16,30', F, 'none', 0)],
  ],
  指南针: [
    ['compass-n', '指北针', poly('24,5 32,24 24,20 16,24', F, S, 1) + poly('24,43 32,24 24,28 16,24', 'none', F, 2.5)],
    ['compass-4', '四向针', poly('24,5 29,24 24,19 19,24', F, 'none', 0) + poly('24,43 29,24 24,29 19,24', F, 'none', 0) + poly('5,24 24,19 19,24 24,29', F, 'none', 0) + poly('43,24 24,19 29,24 24,29', F, 'none', 0)],
    ['compass-8', '八角星', poly('24,4 28,18 42,12 32,24 42,36 28,30 24,44 20,30 6,36 16,24 6,12 20,18', F, S, 1)],
    ['compass-dial', '罗盘', c(24, 24, 17, 'none', F, 3) + poly('24,9 29,24 24,21 19,24', F, 'none', 0) + poly('24,39 29,24 24,27 19,24', 'none', F, 2)],
    ['compass-tri', '北向三角', poly('24,6 40,40 24,32 8,40', F, S, 1)],
    ['compass-cross', '方位十字', p('M24 5 V43 M5 24 H43', 'none', F, 3) + c(24, 24, 4, F, 'none', 0)],
  ],
  树木符号: [
    ['tree-pine', '松树', p('M24 6 L36 22 H30 L39 34 H9 L18 22 H12 Z', F, S, 1) + p('M24 34 V43', 'none', F, 3)],
    ['tree-round', '阔叶树', c(24, 18, 11, F, S, 1) + c(15, 23, 7, F, 'none', 0) + c(33, 23, 7, F, 'none', 0) + p('M24 28 V43', 'none', F, 3)],
    ['tree-double', '双树', p('M15 6 L23 20 H19 L26 32 H4 L11 20 H7 Z', F, 'none', 0) + p('M34 12 L41 24 H38 L44 34 H24 L30 24 H27 Z', F, 'none', 0) + p('M15 32 V42 M34 34 V42', 'none', F, 3)],
    ['tree-forest', '树林', poly('14,8 23,26 5,26', F, 'none', 0) + poly('34,8 43,26 25,26', F, 'none', 0) + poly('24,14 34,36 14,36', F, S, 1) + p('M24 36 V43', 'none', F, 3)],
    ['tree-bush', '灌木', c(14, 28, 8, F, 'none', 0) + c(24, 22, 10, F, 'none', 0) + c(34, 28, 8, F, 'none', 0) + p('M8 38 H40', 'none', F, 3)],
    ['tree-palm', '棕榈', p('M24 22 Q24 32 26 43', 'none', F, 3.5) + p('M24 22 Q12 8 6 16 M24 22 Q18 6 24 5 M24 22 Q36 6 42 16 M24 22 Q38 22 42 30 M24 22 Q10 22 6 30', 'none', F, 3)],
  ],
  手绘要素: [
    ['sketch-circle', '手绘圈', p('M24 7 C36 6 43 16 41 27 C39 39 28 43 18 40 C7 37 5 25 10 15 C14 8 20 7 27 8', 'none', F, 3.5)],
    ['sketch-arrow', '手绘箭头', p('M7 36 Q22 26 40 12 M28 12 L40 12 L38 24', 'none', F, 3.5)],
    ['sketch-wave', '手绘波浪', p('M5 26 Q12 14 19 24 T33 22 T44 18', 'none', F, 3.5)],
    ['sketch-star', '手绘星', p('M24 7 L28 19 L41 19 L31 27 L35 40 L24 32 L13 40 L17 27 L7 19 L20 19 Z', 'none', F, 3.2)],
    ['sketch-cloud', '手绘云', p('M11 34 Q5 34 6 27 Q7 20 14 21 Q16 12 25 14 Q33 11 36 20 Q43 20 42 28 Q41 34 35 34 Z', 'none', F, 3.2)],
    ['sketch-tri', '手绘三角', p('M24 8 L42 38 L7 36 Z', 'none', F, 3.5)],
  ],
  人物符号: [
    ['person-single', '单人', c(24, 14, 6, F, 'none', 0) + p('M13 40 Q13 26 24 26 Q35 26 35 40 Z', F, 'none', 0)],
    ['person-double', '双人', c(17, 15, 5, F, 'none', 0) + c(32, 15, 5, F, 'none', 0) + p('M7 40 Q7 27 17 27 Q27 27 27 40 Z M22 40 Q22 27 32 27 Q42 27 42 40 Z', F, 'none', 0)],
    ['person-crowd', '人群', c(11, 18, 4, F, 'none', 0) + c(24, 13, 5, F, 'none', 0) + c(37, 18, 4, F, 'none', 0) + p('M4 39 Q4 28 11 28 Q18 28 18 39 Z M16 39 Q16 25 24 25 Q32 25 32 39 Z M30 39 Q30 28 37 28 Q44 28 44 39 Z', F, 'none', 0)],
    ['person-avatar', '头像', c(24, 24, 16, 'none', F, 3) + c(24, 19, 5, F, 'none', 0) + p('M15 35 Q24 27 33 35', 'none', F, 3)],
    ['person-walk', '行者', c(27, 11, 5, F, 'none', 0) + p('M26 18 L20 29 L28 32 L30 42 M20 29 L12 36 M23 22 L34 26', 'none', F, 3.5)],
    ['person-team', '团队', c(24, 12, 5, F, 'none', 0) + c(12, 19, 4, F, 'none', 0) + c(36, 19, 4, F, 'none', 0) + p('M15 39 Q15 26 24 26 Q33 26 33 39 Z M5 39 Q5 29 12 29 Q19 29 19 39 Z M29 39 Q29 29 36 29 Q43 29 43 39 Z', F, 'none', 0)],
  ],
  位置标注: [
    ['loc-pin', '定位针', p('M24 43 C24 43 9 27 9 19 A15 15 0 1 1 39 19 C39 27 24 43 24 43 Z', F, S, 1.5) + c(24, 19, 5, S, 'none', 0)],
    ['loc-marker', '地图钉', p('M24 6 L34 16 L24 26 L14 16 Z', F, S, 1) + p('M24 26 V43', 'none', F, 3)],
    ['loc-flag', '旗帜', p('M14 42 V8', 'none', F, 3.5) + poly('14,9 40,15 14,24', F, S, 1)],
    ['loc-dot', '标记点', c(24, 24, 7, F, S, 2) + c(24, 24, 15, 'none', F, 2)],
    ['loc-bubble', '气泡', p('M8 12 H40 V31 H24 L15 40 V31 H8 Z', F, S, 1.5)],
    ['loc-crosshair', '坐标十字', p('M24 4 V16 M24 32 V44 M4 24 H16 M32 24 H44', 'none', F, 3) + c(24, 24, 6, 'none', F, 2.5)],
  ],
  毛笔画: [
    ['brush-dot', '墨点', p('M24 10 C32 10 38 18 38 25 C38 34 31 40 23 39 C14 38 9 30 11 22 C13 14 18 10 24 10 Z', F, 'none', 0)],
    ['brush-stroke', '飞白笔触', p('M6 34 Q18 14 42 12 Q30 24 10 38 Z', F, 'none', 0)],
    ['brush-splash', '泼墨', c(24, 24, 10, F, 'none', 0) + c(11, 14, 3, F, 'none', 0) + c(38, 13, 2.5, F, 'none', 0) + c(40, 34, 3.5, F, 'none', 0) + c(12, 36, 2, F, 'none', 0)],
    ['brush-hook', '毛笔勾', p('M10 14 Q34 8 38 22 Q40 34 24 38 Q14 40 12 32', 'none', F, 5)],
    ['brush-arc', '墨弧', p('M6 38 Q24 6 42 38 Q24 24 6 38 Z', F, 'none', 0)],
    ['brush-slash', '斜笔', p('M9 39 L34 7 Q39 5 41 10 L18 42 Z', F, 'none', 0)],
  ],
  其他符号: [
    ['misc-gear', '齿轮', c(24, 24, 9, 'none', F, 3) + p('M24 4 V11 M24 37 V44 M4 24 H11 M37 24 H44 M10 10 L15 15 M33 33 L38 38 M38 10 L33 15 M15 33 L10 38', 'none', F, 3.5)],
    ['misc-bolt', '闪电', poly('28,5 12,26 23,26 18,43 36,21 25,21', F, S, 1)],
    ['misc-fire', '火焰', p('M24 5 C31 15 38 22 38 31 A14 14 0 0 1 10 31 C10 22 16 17 18 12 C20 17 22 19 24 19 C24 13 24 9 24 5 Z', F, S, 1)],
    ['misc-drop', '水滴', p('M24 6 C31 18 38 25 38 31 A14 14 0 0 1 10 31 C10 25 17 18 24 6 Z', F, S, 1)],
    ['misc-snow', '雪花', p('M24 6 V42 M8 15 L40 33 M40 15 L8 33 M24 6 L19 12 M24 6 L29 12 M24 42 L19 36 M24 42 L29 36', 'none', F, 2.8)],
    ['misc-sun', '太阳', c(24, 24, 9, F, 'none', 0) + p('M24 4 V10 M24 38 V44 M4 24 H10 M38 24 H44 M10 10 L14 14 M34 34 L38 38 M38 10 L34 14 M14 34 L10 38', 'none', F, 3)],
  ],
  建筑: [
    ['bld-house', '房屋', poly('24,6 43,23 38,23 38,42 10,42 10,23 5,23', F, S, 1) + `<rect x="20" y="30" width="8" height="12" fill="${S}"/>`],
    ['bld-tower', '楼宇', `<rect x="10" y="14" width="28" height="28" fill="${F}" stroke="${S}" stroke-width="1.5"/>` + p('M16 20 H22 M26 20 H32 M16 27 H22 M26 27 H32 M16 34 H22 M26 34 H32', 'none', S, 2)],
    ['bld-factory', '工厂', p('M6 42 V24 L18 30 V24 L30 30 V14 H42 V42 Z', F, S, 1.5)],
    ['bld-school', '学校', poly('24,7 43,18 5,18', F, S, 1) + p('M10 20 V40 M38 20 V40 M8 40 H40', 'none', F, 3) + `<rect x="20" y="28" width="8" height="12" fill="${F}"/>`],
    ['bld-hospital', '医院', `<rect x="8" y="10" width="32" height="32" rx="3" fill="${F}" stroke="${S}" stroke-width="1.5"/>` + p('M24 17 V35 M15 26 H33', 'none', S, 4)],
    ['bld-bridge', '桥梁', p('M4 30 H44 M4 38 Q14 24 24 38 Q34 24 44 38 M12 30 V42 M36 30 V42', 'none', F, 3)],
  ],
  物品: [
    ['obj-car', '汽车', p('M7 32 L11 20 H37 L41 32 V38 H7 Z', F, S, 1.5) + c(14, 38, 3.5, S, 'none', 0) + c(34, 38, 3.5, S, 'none', 0) + p('M13 25 H35', 'none', S, 2)],
    ['obj-plane', '飞机', poly('24,5 28,20 43,27 43,31 28,28 27,38 33,42 33,44 24,41 15,44 15,42 21,38 20,28 5,31 5,27 20,20', F, S, 1)],
    ['obj-ship', '船舶', p('M7 28 H41 L35 40 H13 Z', F, S, 1.5) + p('M24 28 V9 M24 11 H38 L34 21 H24', 'none', F, 3)],
    ['obj-train', '列车', `<rect x="12" y="8" width="24" height="27" rx="5" fill="${F}" stroke="${S}" stroke-width="1.5"/>` + p('M16 18 H32 M17 40 L12 44 M31 40 L36 44', 'none', F, 3) + c(18, 30, 2.5, S, 'none', 0) + c(30, 30, 2.5, S, 'none', 0)],
    ['obj-box', '包裹', poly('24,6 41,15 41,33 24,42 7,33 7,15', F, S, 1.5) + p('M7 15 L24 24 L41 15 M24 24 V42', 'none', S, 2)],
    ['obj-camera', '相机', `<rect x="6" y="16" width="36" height="24" rx="3" fill="${F}" stroke="${S}" stroke-width="1.5"/>` + p('M17 16 L20 10 H28 L31 16', 'none', F, 3) + c(24, 28, 7, S, 'none', 0)],
  ],
  户外: [
    ['out-tent', '帐篷', poly('24,8 43,40 5,40', F, S, 1.5) + p('M24 8 V40 M15 40 L24 24 L33 40', 'none', S, 2)],
    ['out-mountain', '山峰', poly('4,40 19,14 29,30 35,21 44,40', F, S, 1.5) + poly('19,14 13,24 25,24', S, 'none', 0)],
    ['out-campfire', '营火', p('M16 40 L32 24 M32 40 L16 24', 'none', F, 4) + p('M24 8 C30 16 33 20 33 25 A9 9 0 0 1 15 25 C15 20 18 16 24 8 Z', F, 'none', 0)],
    ['out-hike', '徒步', c(27, 9, 4, F, 'none', 0) + p('M25 15 L21 27 L30 31 L31 41 M21 27 L12 34 M23 20 L34 24 M12 34 V40', 'none', F, 3) + p('M34 12 L40 40', 'none', F, 2.5)],
    ['out-compass-tent', '露营地', p('M6 40 L18 20 L30 40 Z', F, 'none', 0) + c(36, 17, 6, 'none', F, 2.5) + p('M36 7 V10 M36 24 V27 M26 17 H29 M43 17 H46', 'none', F, 2.5)],
    ['out-leaf', '自然', p('M40 8 C20 8 9 18 9 32 C9 37 12 40 17 40 C31 40 40 28 40 8 Z', F, S, 1.5) + p('M10 40 L30 20', 'none', S, 2.5)],
  ],
  自定义: [
    ['custom-circle', '空心圆', c(24, 24, 14, 'none', F, 4)],
    ['custom-square', '空心方', `<rect x="10" y="10" width="28" height="28" rx="4" fill="none" stroke="${F}" stroke-width="4"/>`],
    ['custom-diamond', '空心菱形', poly('24,7 41,24 24,41 7,24', 'none', F, 4)],
    ['custom-hex', '六边形', poly('24,6 40,15 40,33 24,42 8,33 8,15', 'none', F, 4)],
    ['custom-plus', '加号', p('M24 8 V40 M8 24 H40', 'none', F, 5)],
    ['custom-ring-dot', '环点', c(24, 24, 15, 'none', F, 3.5) + c(24, 24, 5, F, 'none', 0)],
  ],
}

export const ICON_PRESETS = Object.entries(RAW).flatMap(([category, items]) =>
  items.map(([id, name, body]) => ({ id, name, category, body })),
)

const iconMap = new Map(ICON_PRESETS.map((icon) => [icon.id, icon]))

export function getIconById(id) {
  return iconMap.get(id) || null
}

export function getIconsByCategory(category) {
  return ICON_PRESETS.filter((icon) => icon.category === category)
}

/** 生成带主色/描边色的 SVG 字符串（48×48 viewBox） */
export function buildSymbolSvg(iconOrId, color = DEFAULT_SYMBOL_COLOR, strokeColor = '#ffffff', size = 48) {
  const icon = typeof iconOrId === 'string' ? getIconById(iconOrId) : iconOrId
  if (!icon) return ''
  const body = String(icon.body || '')
    .replaceAll('__C__', color)
    .replaceAll('__S__', strokeColor)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${body}</svg>`
}

const uriCache = new Map()
export function symbolSvgDataUri(iconOrId, color = DEFAULT_SYMBOL_COLOR, strokeColor = '#ffffff', size = 48) {
  const key = `${typeof iconOrId === 'string' ? iconOrId : iconOrId?.id}|${color}|${strokeColor}|${size}`
  if (uriCache.has(key)) return uriCache.get(key)
  const svg = buildSymbolSvg(iconOrId, color, strokeColor, size)
  const uri = svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : ''
  uriCache.set(key, uri)
  return uri
}
