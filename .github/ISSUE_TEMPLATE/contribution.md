name: 我要投稿
description: 把你了解的信息写给我们，编辑会整理成页面
title: "[投稿] "
labels: ["投稿"]
body:
  - type: markdown
    attributes:
      value: |
        不用会写 Markdown，把信息说清楚就行。编辑会负责排版、配图和标注来源。
  - type: dropdown
    id: section
    attributes:
      label: 投到哪个栏目
      options:
        - 入学 · 新生
        - 校园生活
        - 学业
        - 成长
        - 常用信息
        - 不确定
    validations:
      required: true
  - type: input
    id: title
    attributes:
      label: 建议的页面标题
      placeholder: 例如「西苑浴室热水时间」「转专业面试流程」
    validations:
      required: true
  - type: textarea
    id: body
    attributes:
      label: 正文 / 要点
      description: 讲清事实：时间、地点、价格、流程、门槛。越具体越好。
    validations:
      required: true
  - type: input
    id: source
    attributes:
      label: 信息来源
      placeholder: 官方通知链接、公众号推文、亲历经验（请注明「亲历」）
    validations:
      required: true
  - type: checkboxes
    id: confirm
    attributes:
      label: 确认
      options:
        - label: 我确认内容不含他人隐私，也不是未经证实的传闻
          required: true
