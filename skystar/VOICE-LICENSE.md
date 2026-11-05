# 固定英语配音的来源与发布依据

核对日期：2026-11-05。范围仅为本目录 `audio/` 中 8 段固定 WAV，均为合成语音；不包含其他模型、其他系统语音或第三方媒体。

## 结论

本次采用 **Bryce Beattie 的 LJSpeech high / Piper `en_US-ljspeech-high`**。训练者对这个具体模型明确标注 `License: public domain`；对应模型卡单独列出 LJSpeech 数据集及 public domain，数据集官网再次明确其文本、录音、标注的公开领域状态。依据这条具体模型、具体训练数据的证据链，本次固定课堂短句 WAV 有明确的公开展示、复制和分发依据。**没有用整个 piper-voices 仓库的 MIT 标签推导每一种声音的许可。**

这是基于已保存的一手来源作出的工程发布判断，不是对全球所有法域、人格权、商标或未来争议的法律保证。LJSpeech 官网说明其 public domain 状态以美国为确定范围，对其他国家使用保留地域说明；不应把本结论描述为全球法律担保。本样课使用新写的普通教学短句、卡通角色 Pip，不宣称录音人代言，也不使用训练语料的原文。

## 一手证据和原文留存

1. [训练者 Bryce Beattie 的模型发布页](https://brycebeattie.com/files/tts/)：页面分别列出 LJSpeech medium 和 high；high 行明确给出 public domain，链接自己的 ONNX/config/checkpoint，末尾允许合法、合乎伦理的用途及镜像传播。原始 HTML 保存在 `evidence/bryce-voice-license.html`。本判断直接依靠该声音发布者的声明，不能外推至其页面上其他许可不同的模型。
2. [本次固定 revision 的 LJSpeech high MODEL_CARD](https://huggingface.co/rhasspy/piper-voices/blob/e7229f7d33a10e145e109b886d661984201ac3c4/en/en_US/ljspeech/high/MODEL_CARD)：指向上述训练者及 LJSpeech 官网，Dataset License 为 public domain。原文保存在 `evidence/ljspeech-high-MODEL_CARD.txt`。
3. [LJ Speech Dataset 官网](https://keithito.com/LJ-Speech-Dataset/)：当前数据集版本 1.1，数据集本身为 public domain；Rights & Usage 中明确美国范围及其他地域的不确定性，且无需署名。原始 HTML 保存在 `evidence/ljspeech-dataset.html`。我们仍建议随音频保留这份来源说明。
4. [LibriVox 的 public domain 说明](https://librivox.org/pages/public-domain/)：由 LJSpeech 官网链接，解释录音可使用、复制、销售及其美国法域边界。已通过浏览工具阅读；直接下载遇到 HTTP 403，因此没有伪造离线原文。核心证据 1—3 已实际下载。
5. [Piper v1.8.0 官方 Python API](https://github.com/OHF-Voice/piper1-gpl/blob/639388b6317fc4731e91d53da42aea68fd4166ff/docs/API_PYTHON.md)、[官方 CLI](https://github.com/OHF-Voice/piper1-gpl/blob/639388b6317fc4731e91d53da42aea68fd4166ff/docs/CLI.md) 及 [PyPI 1.8.0](https://pypi.org/project/piper-tts/1.8.0/)：核对安装方式、实际 API、发布包；完整证据保存在 `evidence/`。
6. [Piper 引擎 GPL-3.0 正文](https://github.com/OHF-Voice/piper1-gpl/blob/639388b6317fc4731e91d53da42aea68fd4166ff/COPYING)：原文保存为 `evidence/piper-COPYING-GPL-3.0.txt`。GPL §2 区分程序和程序运行输出：只有输出内容本身构成 covered work 时才适用 GPL。本次网站仅部署生成的固定 WAV，不向浏览器分发 Piper 引擎或模型。本说明不把 GPL 工具运行自动等同于网页整体 GPL；如将来分发引擎/修改源码，应另行履行相应 GPL 义务。

原始证据文件的完整 URL、字节数、SHA-256 见 `evidence/sources-manifest.json`；模型下载证据见 `evidence/model-manifest.json`。上述 HTML 是核对当时的快照，不代表以后页面不会变化。

## 固定版本与校验值

| 对象 | 版本或 SHA-256 |
| --- | --- |
| 模型库 revision | `e7229f7d33a10e145e109b886d661984201ac3c4` |
| `en_US-ljspeech-high.onnx` | `5d4f08ba6a2a48c44592eed3ce56bf85e9de3dd4e20df90541ae68a8310c029a` |
| `en_US-ljspeech-high.onnx.json` | `7e1f4634af596d83cca997fb7a931ba80b70f8a316a2655ee69c55365e0ace14` |
| Piper Python 发行版 | `piper-tts==1.8.0` |
| Piper v1.8.0 源码 revision | `639388b6317fc4731e91d53da42aea68fd4166ff` |
| 本机实际安装 wheel | `piper_tts-1.8.0-cp39-abi3-macosx_10_9_x86_64.whl` |
| 上述 wheel 的 PyPI SHA-256 | `98c7dd791b2be0f8732e5c9cefd86c54200ac0360e43c643c937bf18ac0e941a` |

模型为 114,199,011 字节；配置为 4,970 字节。生成脚本在使用缓存或下载新文件时都验证上述两项 SHA-256，不接受 `main` 的后续漂移版本。

模型卡 high 的 Training 段存在复制 medium 文本的明显不一致（medium / 1000 epochs），训练者官网 high 行则写 high / 2000 epochs；因此不把 epoch 数作为已核实模型属性。两处与具体模型相关的 public domain 声明一致，模型身份以固定路径、revision、LFS SHA-256 为准。

## 生成方式和实际验证

使用官方 `PiperVoice.load()` 和 `voice.synthesize_wav()`，参数为：`length_scale=1.5`、`noise_scale=0.5`、`noise_w_scale=0.6`、`normalize_audio=True`、`volume=0.85`。通过模型的 length scale 降低语速，未通过改变采样率/浏览器播放速度改变音高。每段增加前后各 100 ms 的数字静音，以减少短句起音或尾音被播放器切断的可能。

复现方法：安装 `piper-tts==1.8.0`，从上述固定 revision 下载模型及配置并核对 SHA-256，使用官方 Python API 和上述参数生成台词，保存为 WAV 后加入前后各 100 ms 静音。构建制品含 `src/generate_audio.py`、`requirements.txt`、单元测试及完整的来源和输出校验清单；引擎和模型是构建工具，不作为网页运行依赖。

8 个 WAV 均为 22,050 Hz、单声道、PCM signed 16-bit。逐文件完整解码、帧长度一致性、非空、duration、RMS、峰值及非静音比例校验结果和文件 SHA-256 见 `audio-manifest.json`；另使用 ffmpeg 逐文件完整解码。验证可以证明文件完整且非静音，**不能代替真人试听对发音、自然度及四年级课堂适用性的判断**。本任务没有可用的音频内容评听工具，未声称完成人工评听或 ASR 文本核验。

固定脚本可复跑生成同一台词、同一模型、同一参数的配音；Piper/ONNX 推理包含随机成分及平台差异，不承诺每次重生成得到完全相同的 WAV SHA-256。当前交付的文件版本以 `audio-manifest.json` 中记录为准。

## 发布时建议保留的标注

> Fixed English lesson clips generated locally with Piper 1.8.0 using Bryce Beattie's LJSpeech high voice (public domain) and the LJ Speech Dataset (public domain). See VOICE-LICENSE.md for pinned sources and scope.

只需向网站复制 `audio/*.wav` 和此说明及必要来源链接；不要将临时 venv、ONNX 模型、构建依赖或整个审计快照目录意外上传为前端运行资源。
