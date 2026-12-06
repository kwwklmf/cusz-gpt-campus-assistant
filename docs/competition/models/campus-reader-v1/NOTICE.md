# 校园问答的中文阅读模型

本目录的 `reader.onnx` 是 `wptoux/albert-chinese-large-qa` 的浏览器部署版本。上游模型作者使用百度 WebQA 和 DuReader 训练抽取式阅读模型，公开权重与词表采用 Apache License 2.0。原始模型卡和完整许可随附在本目录。[上游模型及固定版本](https://huggingface.co/wptoux/albert-chinese-large-qa/tree/02a1762ffdc88ce77fad185f9c3098dba0f27ece)

2026-12-06，校园问答项目将 PyTorch 权重导出为 ONNX opset 17，为可变长且无填充的单条输入提供 `input_ids` 和 `token_type_ids` 两个 INT32 张量，并将主要矩阵按通道保存为有符号八位整数。运行时还原浮点权重并计算答案起止位置。`vocab.txt` 保留上游原件。

| 文件 | SHA-256 |
| --- | --- |
| 上游 `pytorch_model.bin` | `7ce291dd15f30272c28b1452326e50b1a921ddd763191693a9f2f4506adf163d` |
| `reader.onnx` | `d86b888c8bc5f3688b802793600a62a575747903f95912bc961c2ea015da847c` |
| `vocab.txt` | `45bbac6b341c319adc98a532532882e91a9cefc0329aa57bac9ae761c27b291c` |

浏览器在用户请求模型提取后，同站加载权重、词表和 ONNX Runtime Web 1.22.0，在 Web Worker 中使用单线程 WebAssembly 推理。模型从提交给它的原文中选取连续片段，也可能在证据不足时选错。请结合相邻原文和来源链接核对答案。运行时的 MIT 许可与第三方声明随附在 `vendor/onnxruntime-web-1.22.0`。[Microsoft ONNX Runtime 1.22.0](https://github.com/microsoft/onnxruntime/releases/tag/v1.22.0)
