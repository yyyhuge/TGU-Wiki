import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vitepress'

/**
 * 单一部署来源：base 只从环境变量读取，CI 与本地保持一致。
 *   VITEPRESS_BASE=/tiangong-wiki/   → GitHub Pages 项目站点
 *   VITEPRESS_BASE 留空              → 根域名（自定义域名 / 其他静态托管）
 * 不要再改这里的常量，也不要在命令行传 --base（否则 head 与资源前缀会不一致）。
 */
const normalizeBase = (raw?: string) => {
  if (!raw || raw === '/') return '/'
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`
  return withSlash.endsWith('/') ? withSlash : `${withSlash}/`
}

const BASE = normalizeBase(process.env.VITEPRESS_BASE)
const SITE_URL = (process.env.VITEPRESS_SITE_URL ?? '').replace(/\/+$/, '')
const REPO = process.env.VITEPRESS_REPO ?? 'yyyhuge/TGU-Wiki'
// 站点主品牌是 TGU Wiki（天工 Wiki 为中文名）：导航栏、页标题、og:site_name 统一用它
const SITE_NAME = 'TGU Wiki'
const SITE_NAME_CN = '天工 Wiki'
const SITE_DESC =
  '天津工业大学非官方校园知识库：新生报到、校园生活、选课绩点与成长路径'

/** 站点根地址（含 base），用于 canonical / og:url */
const origin = SITE_URL ? `${SITE_URL}${BASE}` : ''

/**
 * 学生手册是脚本生成的 35 个页面，侧栏按文件名序号读取，
 * 标题取各页 frontmatter 的 title，避免手写一份会过期的清单。
 */
const handbookSidebar = () => {
  const dir = join(process.cwd(), 'docs', 'handbook')
  try {
    const items = readdirSync(dir)
      .filter((f) => f.endsWith('.md') && f !== 'index.md')
      .sort()
      .map((f) => {
        const raw = readFileSync(join(dir, f), 'utf8')
        const m = raw.match(/^title:\s*(.+)$/m)
        const title = m ? m[1].trim() : f.replace(/\.md$/, '')
        return { text: title, link: `/handbook/${f.replace(/\.md$/, '')}` }
      })
    return [{ text: '学生手册（2026）', items: [{ text: '全文目录', link: '/handbook/' }, ...items] }]
  } catch {
    return []
  }
}

export default defineConfig({
  lang: 'zh-CN',
  title: SITE_NAME,
  description: SITE_DESC,
  base: BASE,
  lastUpdated: true,
  // public/files 下是 docx/pdf 等原文件下载，不是站点页面，不参与死链检查
  ignoreDeadLinks: [/^\/files\//],

  markdown: {
    // 正文图片默认懒加载，长图文页首屏更快
    image: { lazyLoading: true },
    config(md) {
      // 给表格套一层可横向滚动的容器：宽表在手机上不撑破页面，窄表铺满版心
      md.renderer.rules.table_open = () =>
        '<div class="table-wrap" tabindex="0"><table>\n'
      md.renderer.rules.table_close = () => '</table></div>\n'
    }
  },

  // 只有配置了正式域名才生成 sitemap，避免产出指向 localhost 的死链
  ...(SITE_URL ? { sitemap: { hostname: SITE_URL } } : {}),

  head: [
    // 注意：base 已在上面统一，这里必须用 BASE 拼，不能写死 '/'
    ['link', { rel: 'icon', type: 'image/png', href: `${BASE}favicon.png` }],
    ['link', { rel: 'apple-touch-icon', href: `${BASE}apple-touch-icon.png` }],
    ['link', { rel: 'manifest', href: `${BASE}site.webmanifest` }],
    ['meta', { name: 'theme-color', content: '#74256a' }],
    ['meta', { name: 'format-detection', content: 'telephone=no' }],
    ['meta', { name: 'author', content: 'TGU Wiki 贡献者' }],
    ['meta', { property: 'og:site_name', content: SITE_NAME }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:locale', content: 'zh_CN' }],
    ['meta', { name: 'keywords', content: '天津工业大学,新生入学,报到流程,选课,绩点,宿舍,食堂,校园攻略,非官方' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }]
  ],

  /**
   * 按页生成 SEO 元信息：description / keywords / canonical / Open Graph /
   * Twitter Card / JSON-LD（首页 WebSite + Organization，内页 Article + 面包屑）。
   * 页面级 description 优先，缺省回落到站点描述；无正式域名时不写绝对地址。
   */
  transformHead({ pageData }) {
    const fm = pageData.frontmatter as Record<string, any>
    const title = fm.title ? `${fm.title} | ${SITE_NAME}` : pageData.title || SITE_NAME
    const description = (fm.description as string) || SITE_DESC

    const rel = pageData.relativePath.replace(/\.md$/, '').replace(/(^|\/)index$/, '$1')
    const isHome = rel === ''
    const pageUrl = origin ? `${origin}${rel}` : ''
    const ogImage = `${origin || BASE}og.png`

    const SECTION: Record<string, string> = {
      guide: '入学',
      life: '校园生活',
      study: '学业',
      growth: '成长',
      handbook: '学生手册',
      about: '关于本站'
    }
    const seg = rel.split('/').filter(Boolean)

    const tags: [string, Record<string, string>][] = [
      ['meta', { name: 'description', content: description }],
      ['meta', { name: 'robots', content: 'index,follow,max-image-preview:large,max-snippet:-1' }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:type', content: isHome ? 'website' : 'article' }],
      ['meta', { property: 'og:image', content: ogImage }],
      ['meta', { property: 'og:image:width', content: '1200' }],
      ['meta', { property: 'og:image:height', content: '630' }],
      ['meta', { property: 'og:image:alt', content: `${SITE_NAME}（${SITE_NAME_CN}）：天津工业大学非官方校园知识库` }],
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
      ['meta', { name: 'twitter:title', content: title }],
      ['meta', { name: 'twitter:description', content: description }],
      ['meta', { name: 'twitter:image', content: ogImage }]
    ]

    if (Array.isArray(fm.tags) && fm.tags.length) {
      tags.push(['meta', { name: 'keywords', content: [...fm.tags, '天津工业大学', '新生入学'].join(',') }])
    }
    if (!isHome && fm.updated) {
      tags.push(['meta', { property: 'article:modified_time', content: String(fm.updated) }])
    }
    if (pageUrl) {
      tags.push(['link', { rel: 'canonical', href: pageUrl }])
      tags.push(['meta', { property: 'og:url', content: pageUrl }])
    }

    // 结构化数据：首页给站点级信息，内页给文章 + 面包屑
    const publisher = {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: `${origin || BASE}logo.png` }
    }
    const faq = [
      {
        q: '天津工业大学新生报到需要带哪些证件？',
        a: '录取通知书、身份证原件及复印件、近期一寸免冠照若干、户口迁移证（自愿）、党团关系材料、纸质档案（保持密封）、缴费凭证。详见站内「报到流程」页。'
      },
      {
        q: '宿舍限电功率是多少？',
        a: '每间宿舍合计 800W，单个插口 300W；电热类器具（电煮锅、电水壶、电热毯）一律禁止，微波炉与公用吹风机在一楼。'
      },
      {
        q: '快递在哪里取？',
        a: '邮政在东苑第一食堂后；其余快递集中在望星运动场西侧的菜鸟驿站，取件需要取件码。'
      },
      {
        q: '阳光跑（闪动校园）要跑多少？',
        a: '男生每次 2—3 公里、学期 80 公里；女生每次 1.5—2.5 公里、学期 60 公里；每公里不超过 10 分钟，每天最多 1 次，每周 3—7 次。'
      },
      {
        q: '校园一卡通怎么充值和补办？',
        a: '充值可用企业微信「校园一卡通」、支付宝「校园派」或圈存机；丢失可在东苑一食堂工商银行旁自助补卡，补卡费从卡内扣除，需提前充值约 20 元。'
      }
    ]
    const jsonld = isHome
      ? {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: SITE_NAME,
          alternateName: `${SITE_NAME_CN}（天津工业大学非官方校园知识库）`,
          description: SITE_DESC,
          inLanguage: 'zh-CN',
          ...(origin
            ? {
                url: origin,
                potentialAction: {
                  '@type': 'SearchAction',
                  target: `${origin}?q={search_term_string}`,
                  'query-input': 'required name=search_term_string'
                }
              }
            : {}),
          publisher
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: fm.title || pageData.title || SITE_NAME,
          description,
          inLanguage: 'zh-CN',
          ...(fm.updated ? { datePublished: String(fm.updated), dateModified: String(fm.updated) } : {}),
          ...(pageUrl ? { mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl } } : {}),
          author: { '@type': 'Organization', name: `${SITE_NAME} 贡献者` },
          publisher,
          isAccessibleForFree: true
        }

    const breadcrumb = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', ...(origin ? { item: origin } : {}) },
        ...(seg.length > 1 && SECTION[seg[0]]
          ? [{ '@type': 'ListItem', position: 2, name: SECTION[seg[0]] }]
          : []),
        ...(isHome
          ? []
          : [{ '@type': 'ListItem', position: seg.length > 1 ? 3 : 2, name: fm.title || pageData.title || '' }])
      ]
    }

    tags.push(['script', { type: 'application/ld+json' }, JSON.stringify(jsonld)])
    if (!isHome) tags.push(['script', { type: 'application/ld+json' }, JSON.stringify(breadcrumb)])

    // 首页额外输出 FAQPage，让搜索引擎直接展示常见问题
    if (isHome) {
      const faqLd = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        }))
      }
      tags.push(['script', { type: 'application/ld+json' }, JSON.stringify(faqLd)])
    }

    return tags
  },

  /**
   * robots.txt 里声明 sitemap 需要绝对域名；未配置域名时不写这行，
   * 避免指向不存在的地址。文件落在 dist 根目录。
   */
  buildEnd(siteConfig) {
    if (!SITE_URL) return
    const body = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}${BASE}sitemap.xml\n`
    writeFileSync(join(siteConfig.outDir, 'robots.txt'), body, 'utf8')
  },

  themeConfig: {
    logo: { light: '/logo.png', dark: '/logo-badge.png', alt: '天津工业大学校标' },
    siteTitle: SITE_NAME,

    // 顶栏：五个内容板块 + 「常用信息」「参与」两个分组，GitHub 入口放右侧图标
    nav: [
      { text: '入学', link: '/guide/checkin', activeMatch: '^/guide/' },
      { text: '生活', link: '/life/canteen', activeMatch: '^/life/' },
      { text: '学业', link: '/study/course', activeMatch: '^/study/' },
      { text: '成长', link: '/growth/clubs', activeMatch: '^/growth/' },
      { text: '手册', link: '/handbook/', activeMatch: '^/handbook/' },
      {
        text: '常用信息',
        activeMatch: '^/about/(links|service-center|wechat-accounts|friends)',
        items: [
          { text: '常用网址与电话', link: '/about/links' },
          { text: '师生服务中心', link: '/about/service-center' },
          { text: '常用公众号', link: '/about/wechat-accounts' },
          { text: '友链 · 高校 Wiki', link: '/about/friends' }
        ]
      },
      {
        text: '参与',
        activeMatch: '^/about/(contributing|style-guide|disclaimer|changelog|handbook)',
        items: [
          { text: '贡献指南', link: '/about/contributing' },
          { text: '写作规范', link: '/about/style-guide' },
          { text: '免责声明', link: '/about/disclaimer' },
          { text: '更新日志', link: '/about/changelog' }
        ]
      }
    ],

    socialLinks: [
      {
        icon: {
          // 内联 GitHub 图标，避免运行时请求 api.iconify.design
          svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.17 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>'
        },
        link: 'https://github.com/yyyhuge/TGU-Wiki',
        ariaLabel: 'GitHub 仓库'
      }
    ],

    externalLinkIcon: true,

    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
    sidebarMenuLabel: '菜单',
    returnToTopLabel: '回到顶部',
    langMenuLabel: '切换语言',
    skipToContentLabel: '跳到正文',

    sidebar: {
      '/guide/': [
        {
          text: '入学 · 按时间顺序',
          items: [
            { text: '① 报到流程与材料', link: '/guide/checkin' },
            { text: '② 行李与物品清单', link: '/guide/packing' },
            { text: '③ 到校交通', link: '/guide/transport' },
            { text: '④ 宿舍与入住', link: '/guide/dorm' },
            { text: '⑤ 缴费与绿色通道', link: '/guide/payment' },
            { text: '⑥ 军训', link: '/guide/military' },
            { text: '全景：新生闯关攻略', link: '/guide/freshman-quest' },
            { text: '校历与时间节点', link: '/guide/calendar' },
            { text: '寒暑假与留校', link: '/guide/vacation' }
          ]
        },
        {
          text: '安全与身心',
          items: [
            { text: '新生防骗清单', link: '/guide/anti-fraud' },
            { text: '心理健康与求助', link: '/guide/mental-health' }
          ]
        },
        {
          text: '参考资料（官方原版）',
          items: [
            { text: '招生与就业入口', link: '/guide/admission' },
            { text: '2026 报考指南（原版）', link: '/guide/admission-guide' },
            { text: '2025 入学手册（全文）', link: '/guide/enrollment-handbook' }
          ]
        }
      ],
      '/life/': [
        {
          text: '吃住用',
          items: [
            { text: '食堂', link: '/life/canteen' },
            { text: '快递与驿站', link: '/life/express' },
            { text: '校园一卡通', link: '/life/card' },
            { text: '底商与服务网点', link: '/life/shops' },
            { text: '医疗与医保', link: '/life/health' }
          ]
        },
        {
          text: '学习与运动',
          items: [
            { text: '图书馆与自习', link: '/life/library' },
            { text: '自习与空教室', link: '/life/self-study' },
            { text: '体育场馆', link: '/life/sports' },
            { text: '阳光跑（闪动校园）', link: '/life/running' },
            { text: '体育课免修申请', link: '/life/pe-exemption' }
          ]
        },
        {
          text: '账号与网络',
          items: [
            { text: '常用软件与账号', link: '/life/apps' },
            { text: '校园网与信息化服务', link: '/life/network' }
          ]
        },
        {
          text: '延伸阅读',
          items: [{ text: '心理健康与求助', link: '/guide/mental-health' }]
        }
      ],
      '/study/': [
        {
          text: '选课与课程',
          items: [
            { text: '学院与专业', link: '/study/colleges' },
            { text: '培养方案与课程结构', link: '/study/programs' },
            { text: '选课与培养方案', link: '/study/course' },
            { text: '选课系统使用攻略', link: '/study/selection-guide' },
            { text: '超星泛雅 / 学习通', link: '/study/chaoxing' }
          ]
        },
        {
          text: '成绩与考试',
          items: [
            { text: '学分绩与绩点', link: '/study/gpa' },
            { text: '考试 · 补考 · 重修', link: '/study/exam' },
            { text: '学籍与异动', link: '/study/status' },
            { text: '纪律与处分', link: '/study/discipline' }
          ]
        },
        {
          text: '奖助与荣誉',
          items: [
            { text: '奖助学金与综测', link: '/study/scholarship' },
            { text: '综测与德育评价', link: '/study/evaluation' },
            { text: '学生荣誉体系', link: '/study/honors' }
          ]
        },
        {
          text: '发展方向',
          items: [
            { text: '转专业与辅修', link: '/study/transfer' },
            { text: '转专业接收名额', link: '/study/transfer-quota' },
            { text: '学科竞赛目录', link: '/study/competitions' }
          ]
        },
        {
          text: '延伸阅读',
          items: [{ text: '学生手册速查', link: '/about/handbook' }]
        }
      ],
      '/growth/': [
        {
          text: '社团与活动',
          items: [
            { text: '学生组织与社团', link: '/growth/clubs' },
            { text: '注册社团名录', link: '/growth/clubs-directory' },
            { text: '校园特色活动', link: '/growth/activities' }
          ]
        },
        {
          text: '实践与项目',
          items: [
            { text: '特色培养项目', link: '/growth/honors-programs' },
            { text: '实践与竞赛', link: '/growth/practice' },
            { text: '三下乡社会实践', link: '/growth/practice#一、暑期-三下乡-社会实践' },
            { text: '大学生创新创业训练计划', link: '/growth/practice#二、大学生创新创业训练计划-大创' },
            { text: '中国国际大学生创新大赛', link: '/growth/practice#三、中国国际大学生创新大赛' }
          ]
        },
        {
          text: '资助与出路',
          items: [
            { text: '资助与助学', link: '/growth/aid' },
            { text: '就业与升学', link: '/growth/employment' },
            { text: '毕业与离校', link: '/growth/graduation' }
          ]
        },
        {
          text: '延伸阅读',
          items: [{ text: '奖助学金与综测', link: '/study/scholarship' }]
        }
      ],
      '/about/': [
        {
          text: '关于本站',
          items: [
            { text: '常用网址与电话', link: '/about/links' },
            { text: '师生服务中心', link: '/about/service-center' },
            { text: '常用公众号', link: '/about/wechat-accounts' },
            { text: '友链 · 其他高校 Wiki', link: '/about/friends' },
            { text: '免责声明', link: '/about/disclaimer' },
            { text: '贡献指南', link: '/about/contributing' },
            { text: '写作规范', link: '/about/style-guide' },
            { text: '更新日志', link: '/about/changelog' }
          ]
        }
      ],
      '/handbook/': handbookSidebar(),
    },

    search: {
      provider: 'local',
      options: {
        locales: {
          root: {
            translations: {
              button: { buttonText: '搜索', buttonAriaLabel: '搜索' },
              modal: {
                displayDetails: '显示详细列表',
                resetButtonTitle: '清除查询',
                backButtonTitle: '关闭搜索',
                noResultsText: '没有找到相关内容',
                footer: {
                  selectText: '选择',
                  navigateText: '切换',
                  closeText: '关闭'
                }
              }
            }
          }
        }
      }
    },

    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    lastUpdated: { text: '最后更新于' },
    darkModeSwitchLabel: '外观',
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录',

    // 仓库地址固定，编辑链接靠它
    editLink: {
      pattern: `https://github.com/${REPO}/edit/main/docs/:path`,
      text: '在 GitHub 上编辑此页'
    },

    footer: {
      message:
        '<strong>TGU Wiki（天工 Wiki）</strong>：本站为<strong>非官方</strong>学生共建知识库，内容仅供参考；一切以学校官方发布为准。',
      copyright: '内容采用 CC BY-NC-SA 4.0 协议共享'
    }
  }
})
