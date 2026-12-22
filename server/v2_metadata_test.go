package main

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestLegacyMetaJSONLoadsWithDefaults(t *testing.T) {
	dataDir := t.TempDir()
	siteDir := filepath.Join(dataDir, "sites", "legacy-demo")
	if err := os.MkdirAll(siteDir, 0o750); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(siteDir, "index.html"), []byte("<h1>legacy</h1>"), 0o640); err != nil {
		t.Fatal(err)
	}
	// 模拟老版本 meta.json：不含 kind / category / featured / hidden 字段
	legacyJSON := `{
  "legacy-demo": {
    "name": "legacy-demo",
    "title": "旧版展品",
    "description": "历史数据兼容测试",
    "url": "/s/legacy-demo/",
    "origin": "legacy.html",
    "files": 1,
    "size": 15,
    "createdAt": "2026-10-01T00:00:00Z",
    "updatedAt": "2026-10-02T00:00:00Z"
  }
}`
	if err := os.WriteFile(filepath.Join(dataDir, "meta.json"), []byte(legacyJSON), 0o640); err != nil {
		t.Fatal(err)
	}

	store, err := NewStore(dataDir)
	if err != nil {
		t.Fatalf("NewStore failed on legacy meta.json: %v", err)
	}
	site, ok := store.Get("legacy-demo")
	if !ok {
		t.Fatal("legacy-demo not loaded")
	}
	if site.Kind != "work" || site.Category != "" || site.Featured || site.Hidden {
		t.Fatalf("unexpected defaults for legacy site: %+v", site)
	}
}

func TestV2MetadataPatchPreservesOmittedFieldsAndValidates(t *testing.T) {
	app := newTestApp(t)
	if res := performUpload(t, app, "tool.html", []byte("<h1>tool</h1>"), "my-tool", false); res.Code != http.StatusCreated {
		t.Fatalf("upload status=%d body=%s", res.Code, res.Body.String())
	}

	// 设置完整 v2 元数据
	patchReq := httptest.NewRequest(http.MethodPatch, "https://site.test/api/sites/my-tool",
		strings.NewReader(`{"title":"像素工坊","description":"本地像素抖动","kind":"tool","category":"图像工具","featured":true,"hidden":true}`))
	patchReq.Host = "site.test"
	patchReq.Header.Set("Authorization", "Bearer "+testToken)
	patchReq.Header.Set("Content-Type", "application/json")
	res := httptest.NewRecorder()
	app.routes().ServeHTTP(res, patchReq)
	if res.Code != http.StatusOK {
		t.Fatalf("patch v2 status=%d body=%s", res.Code, res.Body.String())
	}

	// 老客户端只更新 title 和 description，不能抹掉 kind/category/featured/hidden
	legacyPatch := httptest.NewRequest(http.MethodPatch, "https://site.test/api/sites/my-tool",
		strings.NewReader(`{"title":"像素工坊 v2","description":"更新简介"}`))
	legacyPatch.Host = "site.test"
	legacyPatch.Header.Set("Authorization", "Bearer "+testToken)
	legacyPatch.Header.Set("Content-Type", "application/json")
	res2 := httptest.NewRecorder()
	app.routes().ServeHTTP(res2, legacyPatch)
	if res2.Code != http.StatusOK {
		t.Fatalf("legacy patch status=%d body=%s", res2.Code, res2.Body.String())
	}

	site, ok := app.store.Get("my-tool")
	if !ok {
		t.Fatal("site missing")
	}
	if site.Title != "像素工坊 v2" || site.Kind != "tool" || site.Category != "图像工具" || !site.Featured || !site.Hidden {
		t.Fatalf("legacy patch clobbered v2 fields: %+v", site)
	}

	// 覆盖上传不传新字段，也应保留原新字段
	if ovRes := performUpload(t, app, "tool2.html", []byte("<h1>tool v2</h1>"), "my-tool", true); ovRes.Code != http.StatusCreated {
		t.Fatalf("overwrite status=%d body=%s", ovRes.Code, ovRes.Body.String())
	}
	site, _ = app.store.Get("my-tool")
	if site.Kind != "tool" || site.Category != "图像工具" || !site.Featured || !site.Hidden {
		t.Fatalf("overwrite clobbered v2 fields: %+v", site)
	}

	// 校验非法 kind 应被拒绝
	badPatch := httptest.NewRequest(http.MethodPatch, "https://site.test/api/sites/my-tool",
		strings.NewReader(`{"kind":"invalid"}`))
	badPatch.Host = "site.test"
	badPatch.Header.Set("Authorization", "Bearer "+testToken)
	badPatch.Header.Set("Content-Type", "application/json")
	badRes := httptest.NewRecorder()
	app.routes().ServeHTTP(badRes, badPatch)
	if badRes.Code != http.StatusBadRequest {
		t.Fatalf("want 400 for invalid kind, got %d body=%s", badRes.Code, badRes.Body.String())
	}
}

func TestHiddenSiteFilteredOnPublicButVisibleOnAdminAndDirectURL(t *testing.T) {
	app := newTestApp(t)
	app.cfg.PublicHost = "site.test"
	app.cfg.AdminHost = "deploy.test"
	app.cfg.ContentHost = "pages.test"
	app.cfg.PublicBaseURL = "https://site.test"
	app.cfg.AdminBaseURL = "https://deploy.test"
	app.cfg.ContentBaseURL = "https://pages.test"

	// 上传一个公开项 + 一个隐藏项
	uploadWithMeta := func(name, kind, category string, featured, hidden bool) {
		var body bytes.Buffer
		w := multipart.NewWriter(&body)
		_ = w.WriteField("name", name)
		_ = w.WriteField("title", name+" title")
		_ = w.WriteField("kind", kind)
		_ = w.WriteField("category", category)
		if featured {
			_ = w.WriteField("featured", "true")
		}
		if hidden {
			_ = w.WriteField("hidden", "true")
		}
		part, _ := w.CreateFormFile("file", "index.html")
		_, _ = io.Copy(part, strings.NewReader("<h1>"+name+"</h1>"))
		_ = w.Close()
		req := httptest.NewRequest(http.MethodPost, "https://deploy.test/api/upload", &body)
		req.Host = "deploy.test"
		req.Header.Set("Content-Type", w.FormDataContentType())
		req.Header.Set("Authorization", "Bearer "+testToken)
		res := httptest.NewRecorder()
		app.routes().ServeHTTP(res, req)
		if res.Code != http.StatusCreated {
			t.Fatalf("upload %s failed: %d %s", name, res.Code, res.Body.String())
		}
	}

	uploadWithMeta("pub-work", "work", "视觉展品", true, false)
	uploadWithMeta("secret-tool", "tool", "实验工具", false, true)

	// 1. Public list filters out hidden
	pubReq := httptest.NewRequest(http.MethodGet, "https://site.test/api/sites", nil)
	pubReq.Host = "site.test"
	pubRes := httptest.NewRecorder()
	app.routes().ServeHTTP(pubRes, pubReq)
	var pubList []SiteResponse
	if err := json.Unmarshal(pubRes.Body.Bytes(), &pubList); err != nil {
		t.Fatal(err)
	}
	if len(pubList) != 1 || pubList[0].Name != "pub-work" || !pubList[0].Featured {
		t.Fatalf("unexpected public list: %+v", pubList)
	}

	// 2. Public analytics excludes hidden
	pubAnaReq := httptest.NewRequest(http.MethodGet, "https://site.test/api/analytics", nil)
	pubAnaReq.Host = "site.test"
	pubAnaRes := httptest.NewRecorder()
	app.routes().ServeHTTP(pubAnaRes, pubAnaReq)
	var pubAna AnalyticsSummary
	_ = json.Unmarshal(pubAnaRes.Body.Bytes(), &pubAna)
	if pubAna.TotalSites != 1 {
		t.Fatalf("public analytics totalSites=%d want=1", pubAna.TotalSites)
	}

	// 3. Admin list includes hidden
	admReq := httptest.NewRequest(http.MethodGet, "https://deploy.test/api/sites", nil)
	admReq.Host = "deploy.test"
	admRes := httptest.NewRecorder()
	app.routes().ServeHTTP(admRes, admReq)
	var admList []SiteResponse
	_ = json.Unmarshal(admRes.Body.Bytes(), &admList)
	if len(admList) != 2 {
		t.Fatalf("admin list len=%d want=2", len(admList))
	}

	// 4. Direct content URL still works for hidden site
	contentReq := httptest.NewRequest(http.MethodGet, "https://pages.test/s/secret-tool/", nil)
	contentReq.Host = "pages.test"
	contentRes := httptest.NewRecorder()
	app.routes().ServeHTTP(contentRes, contentReq)
	if contentRes.Code != http.StatusOK {
		t.Fatalf("hidden direct content status=%d want=200", contentRes.Code)
	}
}

func TestDeleteAndRestorePreservesV2Metadata(t *testing.T) {
	app := newTestApp(t)
	if err := os.MkdirAll(filepath.Join(app.sitesDir, "keep-meta"), 0o750); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(app.sitesDir, "keep-meta", "index.html"), []byte("<h1>ok</h1>"), 0o640); err != nil {
		t.Fatal(err)
	}
	if err := app.store.Save(Site{
		Name: "keep-meta", Title: "保留元数据", Kind: "tool", Category: "极客玩具",
		Featured: true, Hidden: true, URL: "/s/keep-meta/", Origin: "a.html",
		Files: 1, Size: 11, CreatedAt: time.Now().UTC(),
	}); err != nil {
		t.Fatal(err)
	}

	delReq := httptest.NewRequest(http.MethodDelete, "https://site.test/api/sites/keep-meta", nil)
	delReq.Host = "site.test"
	delReq.Header.Set("Authorization", "Bearer "+testToken)
	delRes := httptest.NewRecorder()
	app.routes().ServeHTTP(delRes, delReq)
	if delRes.Code != http.StatusOK {
		t.Fatalf("delete failed: %d %s", delRes.Code, delRes.Body.String())
	}
	var delBody map[string]string
	_ = json.Unmarshal(delRes.Body.Bytes(), &delBody)

	resReq := httptest.NewRequest(http.MethodPost, "https://site.test/api/trash/"+delBody["trashId"]+"/restore", nil)
	resReq.Host = "site.test"
	resReq.Header.Set("Authorization", "Bearer "+testToken)
	resRec := httptest.NewRecorder()
	app.routes().ServeHTTP(resRec, resReq)
	if resRec.Code != http.StatusOK {
		t.Fatalf("restore failed: %d %s", resRec.Code, resRec.Body.String())
	}

	restored, ok := app.store.Get("keep-meta")
	if !ok || restored.Kind != "tool" || restored.Category != "极客玩具" || !restored.Featured || !restored.Hidden {
		t.Fatalf("restored metadata lost v2 fields: %+v", restored)
	}
}
