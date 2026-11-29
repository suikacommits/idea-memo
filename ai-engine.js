// ============================================================
// AIエンジン（AI有りVER専用モジュール）
// ※ no-ai.html からはこのファイルを一切読み込みません
// アダプター方式：Gemini / OpenAI互換(OpenAI, Groq, OpenRouter, Ollama等)
// ============================================================
window.AIEngine = {
  getConfig() {
    const raw = localStorage.getItem("idea_ai_config");
    return raw ? JSON.parse(raw) : {
      provider: "gemini",
      geminiKeyType: "free",
      geminiFreeKey: "",
      geminiPaidKey: "",
      geminiModel: "gemini-2.5-flash",
      compatUrl: "https://api.openai.com/v1/chat/completions",
      compatKey: "",
      compatModel: "gpt-4o-mini"
    };
  },

  saveConfig(cfg) {
    localStorage.setItem("idea_ai_config", JSON.stringify(cfg));
  },

  async processMemo({ text, existingTags, allTagNames, doTag, doRefine }) {
    const cfg = this.getConfig();
    const prompt = this.buildPrompt(text, existingTags, allTagNames, doTag, doRefine);

    let rawResult = "";
    if (cfg.provider === "gemini") {
      const apiKey = cfg.geminiKeyType === "paid" ? cfg.geminiPaidKey : cfg.geminiFreeKey;
      if (!apiKey) throw new Error("Gemini APIキーが設定されていません（設定画面から入力してください）");
      rawResult = await this.callGemini(apiKey, cfg.geminiModel, prompt);
    } else {
      if (!cfg.compatUrl) throw new Error("APIエンドポイントURLが設定されていません");
      rawResult = await this.callOpenAICompat(cfg.compatUrl, cfg.compatKey, cfg.compatModel, prompt);
    }

    return this.parseResponse(rawResult, allTagNames);
  },

  buildPrompt(text, existingTags, allTagNames, doTag, doRefine) {
    let instructions = "以下のアイデアメモを分析し、必ずJSON形式のみで返答してください。余計な前置きやマークダウン記号は不要です。\n";
    if (doTag) {
      instructions += `- 「addedTags」: 次のタグ候補リストの中から、メモ内容に当てはまるタグを最大6個まで選んで配列にしてください（既に手動で付いているタグ: ${JSON.stringify(existingTags)} は除外してOK）。リストにないタグは作らないでください。\nタグ候補リスト: ${JSON.stringify(allTagNames)}\n`;
    } else {
      instructions += `- 「addedTags」: 空の配列 [] を返してください。\n`;
    }
    if (doRefine) {
      instructions += `- 「refinedText」: 元のメモのニュアンスやアイデアを損なわず、後から読み返しやすいように簡潔・明瞭に整えた文章を作成してください。\n`;
    } else {
      instructions += `- 「refinedText」: 空文字 "" を返してください。\n`;
    }
    instructions += `\n出力JSON形式: {"addedTags": ["タグ名"], "refinedText": "整えた文章"}\n\n--- メモ本文 ---\n${text}`;
    return instructions;
  },

  async callGemini(apiKey, model, prompt) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Gemini APIエラー (${res.status}): ${err.slice(0, 150)}`);
    }
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  },

  async callOpenAICompat(url, apiKey, model, prompt) {
    const headers = { "Content-Type": "application/json" };
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: model,
        messages: [
          { role: "system", content: "You are a helpful assistant that outputs only valid JSON." },
          { role: "user", content: prompt }
        ],
        temperature: 0.3
      })
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`APIエラー (${res.status}): ${err.slice(0, 150)}`);
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content || "{}";
  },

  parseResponse(rawText, allTagNames) {
    const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleaned);
    const validSet = new Set(allTagNames);
    const addedTags = Array.isArray(parsed.addedTags)
      ? parsed.addedTags.filter(t => validSet.has(t))
      : [];
    const refinedText = typeof parsed.refinedText === "string" ? parsed.refinedText : "";
    return { addedTags, refinedText };
  }
};
