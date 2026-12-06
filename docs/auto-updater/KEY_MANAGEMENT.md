# Updater signing keys

Tauri uses Minisign/Ed25519 for package signatures. Kairos embeds only the public key in `src-tauri/tauri.conf.json`. The zero-cost workflow needs no Windows Authenticode, macOS Developer ID or Apple notarization credentials. The updater key is the required release signing credential.

## Provision the release environment

Create an environment named **updater-release** in **Settings → Environments**. Allow deployments from release tags matching `v*` only, and require approval by a release maintainer where available. Put both secrets in that environment. Place the contents of the encrypted private key file in `TAURI_SIGNING_PRIVATE_KEY` and its password in `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. The password is optional only for a key generated without one.

A password-protected key for this project was generated in the maintainer's Windows profile under `%LOCALAPPDATA%/Kairos-Release-Keys`. If you have that profile, these PowerShell 7 commands send the two values directly to GitHub without printing them. Run them only after setting up the deployment restrictions.

```powershell
$keys = Join-Path $env:LOCALAPPDATA 'Kairos-Release-Keys'
Get-Content -Raw -LiteralPath (Join-Path $keys 'kairos-updater.key') |
  gh secret set TAURI_SIGNING_PRIVATE_KEY --env updater-release --repo YidanPan/Kairos
if ($LASTEXITCODE -ne 0) { throw 'Private key upload failed' }
Get-Content -Raw -LiteralPath (Join-Path $keys 'password.dpapi') |
  ConvertTo-SecureString |
  ConvertFrom-SecureString -AsPlainText |
  gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD --env updater-release --repo YidanPan/Kairos
if ($LASTEXITCODE -ne 0) { throw 'Key password upload failed' }
gh secret list --env updater-release --repo YidanPan/Kairos
```

Keep an encrypted offline copy of the private key and safeguard its password in a separate password manager. The local DPAPI file can only be decrypted by the Windows account and machine that created it. Use a separate offline recovery method for the password.

## Verify configuration before release

Use `gh secret list --env updater-release --repo YidanPan/Kairos` to confirm the two required names. GitHub applies the environment's deployment rules before jobs receive the secrets. The draft workflow checks that the actual signatures match the public key embedded in the tagged source.

## Generate or rotate a key

From a checkout with the pinned Tauri CLI installed, run `npm run tauri signer generate -- --write-keys /absolute/private/path/kairos-updater.key` and use a password. Run key generation privately. The CLI can show key information. Keep the private key and password outside Git, environment files, build artifacts and log output. Replace the public key in app configuration only as part of an intentional key rotation.

For a planned rotation, first ship a bridge app that embeds the new public key while its updater package is signed with the old key. This requires a separately reviewed, controlled bridge build because the regular workflow verifies artifacts against the key in the tagged app config. Users who skip the bridge will have to install a new build manually once releases switch to the new key. If the old key is lost or compromised, coordinate a verified manual upgrade and retire the old publishing credentials.

[Official Tauri updater signing](https://v2.tauri.app/plugin/updater/#signing-updates) · [GitHub environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
