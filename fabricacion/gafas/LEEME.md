# Gafas de asistencia · archivos de fabricación

Generados con `python tools/fabricar_gafas.py modelo.json fabricacion/gafas` a partir del modelo de `tools/gen_gafas.py`.
Todos los STL son mallas cerradas (estancas), en mm, en la posición de montaje.

| Archivo | Pieza | Cómo se fabrica |
|---|---|---|
| `montura.stl` | Ceja, puente (cámara, sensor, LED), apoyo nasal, terminales y nudillos de la bisagra | Impresión 3D |
| `patilla_izquierda.stl` | Batería y motor de vibración | Impresión 3D |
| `patilla_derecha.stl` | XIAO ESP32-S3, motor, altavoz, botón y salida USB-C | Impresión 3D |
| `tapas.stl` | 5 tapas interiores (holgura 0,15 mm por lado) | Impresión 3D |
| `visor_plantilla.dxf` / `.svg` | Visor desarrollado en plano (198,6 × 51,8 mm) con las ventanas de cámara, sensor y LED | Corte láser en policarbonato de 2 mm |
| `molde_visor.stl` | Molde para curvar el visor | Impresión 3D (PLA, 15 % de relleno) |
| `visor.stl` | El visor ya curvado, por si se prefiere imprimirlo | Impresión 3D o resina |

## Impresión (FDM)

- Material: PETG o PLA+ negro mate. Boquilla de 0,4 mm, capa de 0,15 mm.
- 4 perímetros (1,6 mm) y relleno giroide del 15 %: el modelo es macizo a propósito y el relleno lo pone el laminador.
- Orientación:
  - **Patillas** apoyadas sobre la cara interior plana. Los bolsillos quedan hacia abajo y necesitan soportes solo dentro de ellos.
  - **Montura** boca abajo, con la ceja sobre la cama y soportes en el puente.
  - **Tapas** planas sobre la cama.
- Paredes mínimas alrededor de los componentes: 1,5 mm (XIAO 1,6, batería 1,5, altavoz 1,6, motores 2,6).
- Pasador de la bisagra: los agujeros salen a Ø1,4 en la montura y a Ø1,6 en la patilla. Repasa con broca de 1,4 la montura (ajuste a presión) y con broca de 1,6 la patilla (gira libre).

## Visor

1. Corta la plantilla en policarbonato de 2 mm (el láser deja el canto amarillento; también se puede cortar con fresadora). La línea discontinua es el eje.
2. Caliéntalo a 150–160 °C (horno o pistola de calor) y apóyalo sobre `molde_visor.stl`, centrado por el eje. Déjalo enfriar sujeto con cinta.
3. Espejo negro: lámina de vinilo espejo o tratamiento de un taller óptico.
4. Se pega a la montura con cinta de doble cara de 0,2 mm (tipo tesa 4965) en la ceja, el puente y los terminales. Entre el visor y la montura hay 0,2 mm justo para la cinta.

## Montaje

1. Pasa el cable plano (4 hilos de 0,1 mm o FPC) por el canal de la ceja. Sale por la cara de la junta y entra en cada patilla por un canal de 2 × 2 mm, pegado al eje para que apenas se estire al plegar. Deja 6–8 mm de holgura en el bolsillo.
2. Coloca los componentes en sus bolsillos y cierra las tapas: la de la XIAO con dos tornillos M1,6 × 4 de cabeza plana, las demás a presión con una gota de cianoacrilato.
3. Une cada patilla a la montura con un pasador de acero Ø1,4 × 16 mm (o un tornillo M1,4 × 16).

## Comprobado

- Ninguna pieza se solapa con otra.
- Holguras: 0,2 mm entre el visor y la montura y 0,2 mm en la junta.
- Cada patilla se pliega 110° sin chocar. Con una plegada, la otra llega a 72° y queda apoyada encima.

## Lista de compra

| Cantidad | Pieza |
|---|---|
| 1 | Seeed XIAO ESP32-S3 Sense (cámara OV2640) |
| 1 | Sensor de distancia VL53L1X (módulo de 10 × 7 mm) |
| 1 | Batería LiPo 3,7 V 300 mAh (30 × 20 × 6 mm) |
| 2 | Motores de vibración de moneda Ø8 × 3,2 mm |
| 1 | Altavoz 15 × 11 × 3,5 mm, 8 Ω |
| 1 | LED SMD |
| 2 | Pasadores de acero Ø1,4 × 16 mm |
| 2 | Tornillos M1,6 × 4 mm de cabeza plana |
| 1 | Policarbonato de 2 mm (210 × 60 mm) |
| 1 | Cinta de doble cara de 0,2 mm |
