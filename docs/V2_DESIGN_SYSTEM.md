# Design system Glass V2

La consola adopta el lenguaje visual oscuro y denso de MikroDash: navegación
compacta que se expande, datos monoespaciados, tarjetas translúcidas, tablas
técnicas y estados en pills. Los módulos y datos siguen siendo propios de IaCoC.
MikroDash es un proyecto independiente (MIT); IaCoC no incorpora su código ni
sus assets y no implica afiliación.

Graphite Glass usa grafito profundo y acentos eléctricos. Glass Light usa una
base cálida, marfil, grafito, azul y naranja. Ambos temas comparten componentes
y tokens CSS; no duplicamos páginas ni estilos.

Las animaciones se limitan a entrada, opacity y transform. Respetamos
prefers-reduced-motion y no mantenemos blur o WebGL animado permanentemente.
