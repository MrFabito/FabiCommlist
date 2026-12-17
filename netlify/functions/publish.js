
exports.handler = async (event) => {
  const response = (statusCode, data) => ({
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });

  if (event.httpMethod !== "POST") {
    return response(405, { error: "Método no permitido" });
  }

  const {
    GITHUB_TOKEN,
    GITHUB_OWNER,
    GITHUB_REPO,
    GITHUB_BRANCH,
    ADMIN_PASSWORD
  } = process.env;

  if (!GITHUB_TOKEN || !GITHUB_OWNER || !GITHUB_REPO ||
      !GITHUB_BRANCH || !ADMIN_PASSWORD) {
    return response(500, {
      error: "Faltan variables de configuración en Netlify"
    });
  }

  try {
    const body = JSON.parse(event.body || "{}");

    if (body.password !== ADMIN_PASSWORD) {
      return response(401, { error: "Contraseña incorrecta" });
    }

    if (!Array.isArray(body.levels)) {
      return response(400, { error: "Lista de niveles inválida" });
    }

    const api = `https://api.github.com/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/levels.json`;

    const headers = {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };

    const current = await fetch(
      `${api}?ref=${encodeURIComponent(GITHUB_BRANCH)}`,
      { headers }
    );

    if (!current.ok) {
      const error = await current.json();
      return response(500, {
        error: `Error leyendo GitHub: ${error.message || current.status}`
      });
    }

    const file = await current.json();

    const content = Buffer.from(
      JSON.stringify({ levels: body.levels }, null, 2),
      "utf8"
    ).toString("base64");

    const saved = await fetch(api, {
      method: "PUT",
      headers: {
        ...headers,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: "Actualizar FabiCommlist",
        content,
        sha: file.sha,
        branch: GITHUB_BRANCH
      })
    });

    const result = await saved.json();

    if (!saved.ok) {
      return response(500, {
        error: `Error guardando en GitHub: ${result.message || saved.status}`
      });
    }

    return response(200, {
      success: true,
      message: "Niveles guardados correctamente",
      commit: result.commit?.sha || null
    });

  } catch (error) {
    console.error(error);

    return response(500, {
      error: `Error interno: ${error.message}`
    });
  }
};
