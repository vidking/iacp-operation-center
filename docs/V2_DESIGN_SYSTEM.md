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

La navegación de escritorio empieza en un carril de iconos y se puede ampliar
desde la barra superior. Los encabezados compactos, los filtros y el paginador
de rango comparten proporciones en todos los módulos. Operations y Events usan
filas en lugar de tarjetas por registro. Los detalles tienen encabezado fijo,
contenido con desplazamiento propio y devuelven el foco al control de origen
al cerrar.

En Instances, la columna de red muestra primero la IPv4 observada que publicó
IACP. La consulta de red sólo se activa para KVM encendidas visibles en el
inventario, y el detalle comparte el resultado. Las direcciones asignadas
se rotulan como tales. Las acciones de ciclo de vida se agrupan en el detalle
y dependen del rol local y del estado observado. Las fechas operativas se
muestran en la zona de Costa Rica.

El gráfico del Dashboard agrupa por fecha los eventos devueltos en las páginas
recientes de las fuentes activas. Su intervalo depende de los datos realmente
recibidos. Workers muestra registros resumidos y permite expandir sólo las
ejecuciones que interesa inspeccionar.
