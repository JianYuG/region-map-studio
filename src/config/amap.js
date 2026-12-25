/**
 * 高德底图配置（合规白名单服务商：高德地图 AMap）
 *
 * 重要说明：
 * 1. 高德底图不是开源软件，而是高德开放平台提供的地图瓦片服务，需要自行申请 Web 端 Key。
 * 2. 申请入口：https://console.amap.com/dev/key/app → 创建应用 → 添加 Key → 服务平台选「Web端(JS API)」
 * 3. 前端明文 Key 有被抓取风险：个人使用务必在控制台配置 Referer 域名白名单；
 *    商业用途应通过后端代理鉴权，不要将 Key 直接打包进前端产物。
 * 4. 高德瓦片为 GCJ-02 坐标系（Web Mercator 表达），与阿里 DataV GeoAtlas 边界同坐标系，可直接叠加，无需偏移转换。
 */

// 显式 Key 占位符：请自行申请后替换，或在页面「底图设置」中填写（仅存本机浏览器）
export const AMAP_KEY_PLACEHOLDER = '请在高德开放平台自行申请 Web 端 Key 并替换此占位符'

const envKey = (import.meta.env.VITE_AMAP_KEY || '').trim()
export const DEFAULT_AMAP_KEY = envKey && !envKey.includes('申请') ? envKey : ''

/**
 * 高德底图与注记独立分层：
 * - 矢量/路网：scl=2 返回 512px 无注记底图，scl=1 返回 256px 透明注记层，二者地理范围一致
 * - 影像：style=6 为无注记影像，style=8 为透明道路与地名注记层
 * 因此注记可以作为独立图层开关显示/隐藏，而不影响底图本身。
 */
export const AMAP_BASES = {
  vector: {
    label: '高德标准矢量（无注记）',
    url: 'https://wprd0{1-4}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&scl=2&style=7&x={x}&y={y}&z={z}',
    maxZoom: 18,
    tileSize: 512,
  },
  vectorLabel: {
    label: '高德矢量注记',
    url: 'https://wprd0{1-4}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&scl=1&style=7&x={x}&y={y}&z={z}',
    maxZoom: 18,
    tileSize: 256,
  },
  road: {
    label: '高德路网简版（无注记）',
    url: 'https://webrd0{1-4}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&scl=2&style=8&x={x}&y={y}&z={z}',
    maxZoom: 18,
    tileSize: 512,
  },
  satellite: {
    label: '高德卫星影像',
    url: 'https://webst0{1-4}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}',
    maxZoom: 18,
    tileSize: 256,
  },
  satelliteLabel: {
    label: '高德影像注记',
    url: 'https://webst0{1-4}.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}',
    maxZoom: 18,
    tileSize: 256,
  },
}

export const MAP_ATTRIBUTION =
  '底图 © 高德地图 GS(2025)5996 · 边界数据：阿里云 DataV GeoAtlas（仅供学习交流，非法定界线）'

/**
 * 构造高德 XYZ 瓦片地址。
 * 配置了有效 Key 时附加 key 参数；未配置时使用高德公开瓦片入口用于本地演示。
 */
export function buildAmapUrl(baseKey, userKey = '') {
  const base = AMAP_BASES[baseKey] || AMAP_BASES.vector
  const key = (userKey || DEFAULT_AMAP_KEY || '').trim()
  if (key && key !== AMAP_KEY_PLACEHOLDER) {
    return `${base.url}&key=${encodeURIComponent(key)}`
  }
  return base.url
}
