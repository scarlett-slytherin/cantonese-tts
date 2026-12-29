# 从口播稿到数字人

先用带有专名、数字、多音字的两三句做小样。选定粤语音色后再扩大到整段。未经过实机合成时，只能说明生成了对应格式。

| 目标 | 交付和操作 | 怎样纠音 |
| --- | --- | --- |
| 通用数字人、剪辑器、只收脚本的网站 | 粘贴口播稿 TXT，选择粤语或广东话音色。显示字幕保留原文。 | 平台会自行选音。逐字母缩写先试读，必要时用项目口播词替代。 |
| [HeyGen 语种](https://help.heygen.com/en/articles/11391932-voice-languages-we-support) | 选 Chinese 中的 Cantonese (Traditional) 及相符音色，分场景粘贴纯文本。 | 在 [Brand Glossary](https://help.heygen.com/en/articles/8830251-how-to-use-brand-glossary) 中试读品牌、姓名的发音规则，核对当前引擎是否应用。不要把粤拼当成 IPA。 |
| [腾讯云智能数智人](https://cloud.tencent.com/document/product/1240/102025) | 有可用粤语音色时选择文本驱动。需要锁定说话声时，可在支持音频驱动的项目中导入已审听的音频。 | 先试听文本驱动的多音字功能。若只提供普通话拼音选项，粤语应另行核读。 |
| [阿里云百炼 CosyVoice](https://help.aliyun.com/zh/model-studio/cosyvoice-voice-list) | 复制口播稿到文本输入。可按对应模型和地域选粤语音色，如 longanyue_v3。 | 检查实际模型、音色和地域，无须在正文插入粤拼。 |
| [Azure Speech](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support) | 用 Azure.ssml 作为 SSML 请求正文，默认 zh-HK-HiuMaanNeural。 | [官方粤语标音表](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-ssml-phonetic-sets) 的 zh-HK 使用 sapi，例如銀行的 ph 值为 ngan 4 hong 4。文件只标重点词、语境指定音及手工指定音。 |
| [Google Cloud Text-to-Speech](https://docs.cloud.google.com/text-to-speech/docs/reference/rest/v1/text/synthesize) | Google.json 是 text:synthesize 的请求正文，选 [yue-HK-Standard-A](https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types?hl=en)，输出格式为 MP3。 | 使用 text 字段。检查中英混读，不传 Azure 标记。 |

平台、音色和权限会变。选定具体产品后应核对当前官方格式和字数限制。网页预览和文件导出均不调用平台。词表和对照表为通用 TSV，不能假定任一网站提供直接导入。普通纯文本不能保证强制声调，若必须锁音且目标允许音频驱动，可先用可控读音的合成服务生成声音，试听后再导入。

较长稿件可能导出 JSONL。Google 的每行是一个独立请求体。Azure 的每行带 cue 顺序及 ssml 字段，只提交该字段的 XML，遇超长单条先按语义切分。合并全文的语音文件不自动匹配每条时间码，精确对口型应分条合成、测时并调整。
