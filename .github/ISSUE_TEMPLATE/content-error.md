name: 内容有误
description: 指出某一页写错了什么，附上正确信息和来源
title: "[勘误] "
labels: ["内容勘误"]
body:
  - type: markdown
    attributes:
      value: |
        感谢你帮忙纠错。请尽量写清「哪一页 / 错在哪 / 正确是什么 / 来源在哪」，编辑会在 7 天内处理。
        只写可验证的事实，不写对个人的评价。
  - type: input
    id: page
    attributes:
      label: 页面链接或标题
      placeholder: 例如 https://.../guide/checkin 或「报到流程与材料」
    validations:
      required: true
  - type: textarea
    id: wrong
    attributes:
      label: 哪里不对
      placeholder: 原文说「……」，实际是「……」
    validations:
      required: true
  - type: textarea
    id: correct
    attributes:
      label: 正确信息
      description: 请写清楚具体数字、日期或规则，不要写「大概是」。
    validations:
      required: true
  - type: input
    id: source
    attributes:
      label: 信息来源
      description: 学校官网链接、公众号推文、辅导员/教务处通知等，能附链接最好。
      placeholder: 例如「天工学工」2026-08-20 推文 + 链接
    validations:
      required: true
  - type: checkboxes
    id: confirm
    attributes:
      label: 确认
      options:
        - label: 我确认以上信息不含他人隐私（学号、身份证号、手机号、宿舍门牌等）
          required: true
