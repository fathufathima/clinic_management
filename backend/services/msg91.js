const widgetApi = "https://api.msg91.com/api/v5/widget";

export async function requestMsg91Widget(endpoint, payload) {
  const response = await fetch(`${widgetApi}/${endpoint}`, {
    method: "POST",
    headers: {
      authkey: process.env.MSG_91_AUTH_KEY,
      "content-type": "application/json"
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000)
  });
  const responseText = await response.text();
  let data;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error("MSG91 returned an invalid response.");
  }
  return { ok: response.ok, status: response.status, data };
}

export function isMsg91Failure(result) {
  const { data } = result;
  return !result.ok || data?.type === "error" || data?.status === "fail"
    || data?.hasError === true
    || (Number.isFinite(Number(data?.code)) && Number(data.code) >= 400);
}
