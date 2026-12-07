# Traer cambios de PhoneBox

astra-panel parte de [PhoneBox](https://github.com/ersinkoc/phonebox) (MIT, Ersin KOÇ). El historial de `main` de PhoneBox ya está en este repositorio, así que un merge posterior no parte de cero.

| | |
|---|---|
| Upstream | https://github.com/ersinkoc/phonebox |
| Importado | `main` @ `b0fef8d70c060e25e738b6be360bf65da6f70e51` (2026-12-06) |
| Release etiquetada en ese momento | `v0.10.13` @ `f4d23220cdd41168284ad1cac82386d46887f240` (ancestro de ese `main`) |

El remoto `upstream` es local a cada clon. PhoneBox es público: no hace falta token para leerlo.

```bash
git remote add upstream https://github.com/ersinkoc/phonebox.git
git fetch upstream
git merge upstream/main
```

Si `upstream` ya está (`git remote -v`), no lo añadas otra vez: pasa directo a `git fetch` y `git merge`.

Para quedarte en una release etiquetada en lugar de `main`:

```bash
git fetch upstream --tags
git merge v0.10.13
```

No hagas `git push --tags`. Eso publicaría las etiquetas de PhoneBox en este repositorio, y aquí no se crean releases.

## Qué no hay que pisar al resolver conflictos

Este fork solo cambia lo poco que sigue siendo fácil de mezclar. Si el merge toca estos sitios, conserva el cambio de astra-panel y quédate con el código nuevo de PhoneBox en el resto:

- Título `<h1>astra-panel</h1>` del README y la sección «Para el dueño».
- `android:label="astra-panel"` en `android/app/src/main/AndroidManifest.xml` (la aplicación y el mosaico de ajustes rápidos).
- En `tools/check-release.py`, la comprobación del `<h1>` acepta `PhoneBox` o `astra-panel`. Hace falta: el workflow de build ejecuta ese script, y los README traducidos siguen diciendo PhoneBox.
- Publicación apagada, para que CI no suba nada:
  - `.github/workflows/release.yml`: el job `publish` tiene `if: false` (no crea un GitHub Release ni hace push de los manifiestos de Scoop/winget).
  - `.github/workflows/pages.yml`: sin disparo en `push`, y el job `deploy` con `if: false` (no publica GitHub Pages).
  - `.github/workflows/sign-test.yml`: `if: false` (no llama a SignPath ni sube un binario firmado).
  - `.github/workflows/setup.yml`: sin cron semanal, y los jobs `windows` y `unix` con `if: false` (no descargan ni instalan la release publicada de PhoneBox). El job `lint` se queda.

`scripts/release.ps1` dispara el workflow de release. No lo ejecutes aquí: este repositorio no publica y no tiene los secretos de firma de PhoneBox.

No renombres ensamblados, namespaces, el `applicationId` `net.oxog.phonebox.deskpanel` ni el ejecutable `PhoneBoxAgent`. El build y el merge con upstream dependen de esos nombres.
