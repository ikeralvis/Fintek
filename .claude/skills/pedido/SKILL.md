---
name: pedido
description: Convierte un encargo escrito a vuelapluma en una instrucción clara antes de ejecutarlo.
disable-model-invocation: true
argument-hint: "lo que quieres, tal como te salga"
---

Encargo en bruto:

$ARGUMENTS

No lo ejecutes todavía. Mira solo lo imprescindible del código para concretarlo y devuelve, en español y lo bastante breve para leerlo de un vistazo:

1. **Objetivo**: qué cambia para quien usa la app.
2. **Dónde**: pantallas y ficheros afectados.
3. **Hecho cuando**: cómo se comprueba.
4. **Fuera de alcance**: lo que no se toca.
5. **Dudas**: como mucho dos, solo si la respuesta cambia lo que harías.

Termina preguntando si se ejecuta así.
