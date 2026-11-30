import { describe, expect, it } from "vitest";
import { URL_APK, plataforma } from "./app-movil";

const UA = {
  android:
    "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  ipadModerno:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  windows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

describe("plataforma", () => {
  it("reconoce un celular Android", () => {
    expect(plataforma(UA.android)).toBe("android");
  });

  it("reconoce un iPhone", () => {
    expect(plataforma(UA.iphone)).toBe("ios");
  });

  it("trata como iOS al iPad que se presenta como Mac con pantalla táctil", () => {
    expect(plataforma(UA.ipadModerno, 5)).toBe("ios");
  });

  it("una Mac sin pantalla táctil es escritorio", () => {
    expect(plataforma(UA.ipadModerno, 0)).toBe("escritorio");
  });

  it("Windows es escritorio", () => {
    expect(plataforma(UA.windows)).toBe("escritorio");
  });
});

describe("URL_APK", () => {
  it("apunta siempre a la última versión publicada en GitHub Releases", () => {
    expect(URL_APK).toMatch(
      /^https:\/\/github\.com\/Nickssssss-del\/APPFRONTENDODONTO\/releases\/latest\/download\/OdontoSystem\.apk$/,
    );
  });
});
