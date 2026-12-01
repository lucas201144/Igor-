# ADM — Igor Auto Elétrica (Etapa 3)

**Não production. `noindex`.** 

- `admin/index.html` + `admin/pages/*.html`: shell organizado + menu + empty-state + **atalhos reais**.
- **Não** reimplementa admin; `assets/js/site.js` é dono único de `#login`/`#panel`, `app_metadata.role==='admin'`, `saveCloudConfig`, `uploadImage`, `apply`, `#cfg`.
- Edição real segue no **painel preservado** `../index.html#lg`. 
- **`app_metadata.role==='admin'` + RLS intactos; `service_role` nunca no frontend.** Sem mudar credenciais/DB/RLS.
- **Sem dado inventado; sem botão decorativo; sem duplicar função.**
- `assets/css/admin/*` + `assets/js/admin/*` (Etapa 1/2). 
- **Não verificado contra Supabase real; não render testado.** 
