# Roleta Live (APK)

## Gerar o APK no Android Studio
1. Extraia o zip, abra a pasta `RoletaLive` no Android Studio e aguarde o Gradle sincronizar (baixa SDK e bibliotecas).
2. Menu **Build > Build App Bundle(s) / APK(s) > Build APK(s)**.
3. APK em `app/build/outputs/apk/debug/app-debug.apk`. Copie para o celular e permita instalar de fontes desconhecidas.

Terminal (com Android SDK e JDK 17): `./gradlew assembleDebug`

## Sem Android Studio
Envie o conteúdo da pasta para um repositório no GitHub; a aba **Actions** gera o artefato `RoletaLive-apk`.

## Uso
Digite o @, toque em **Ligar Servidor** e depois em **Abrir Roleta**. Desative a otimização de bateria do app.
Só Rose/Rosa fura a fila por padrão; no Painel, use `*` no filtro para qualquer presente.
As portas 8080 e 21213 ficam abertas na rede local: use só em Wi-Fi de confiança.
