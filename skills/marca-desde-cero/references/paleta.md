# Paleta: algoritmo y cálculo

## Algoritmo
1. **Matiz del acento** (P5, P7): cálido 15°–45° para cercana o viva; frío 190°–230° para confiable o tranquila; verde 140°–170° para salud o calma. Excluye los vetados.
2. **Neutros** teñidos con el matiz del acento (saturación 5–10 %): fondo, superficie, borde, texto secundario, texto principal.
3. **Estados:** éxito, aviso y error con matices distintos del acento. Nunca solo por color.
4. **Ajuste:** si un par falla, oscurece o aclara en pasos de 2 % de luminosidad (HSL u OKLCH) hasta pasar.

## Fórmula del contraste (WCAG 2.x, citada, no copiada)
- Cada canal sRGB de 0 a 1 se linealiza: si c ≤ 0,04045 → c/12,92; si no → ((c+0,055)/1,055)^2,4.
- Luminancia relativa L = 0,2126 R + 0,7152 G + 0,0722 B.
- Razón = (L más clara + 0,05) / (L más oscura + 0,05), con dos decimales.

Cálculo de una línea con node (sin dependencias):
```
node -e "const l=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};const [a,b]=process.argv.slice(1).map(l).sort((x,y)=>y-x);console.log(((a+.05)/(b+.05)).toFixed(2))" "#1F2A37" "#FAF7F2"
```

## Mínimos
- Texto normal 4,5:1; texto grande (≥ 24 px, o ≥ 18,66 px en negrita) 3:1.
- Bordes de campo, anillo de foco e iconos que informan: 3:1.
- Los mismos pares en modo oscuro, si lo hay.

## Ejemplo calculado (fondo #FAF7F2)
| Papel | Color | Razón con el fondo | Uso |
|---|---|---|---|
| Texto principal | `#1F2A37` | 13,60:1 | todo el texto |
| Texto secundario | `#5B6472` | 5,60:1 | texto normal |
| Acento (terracota) | `#B4471F` | 5,09:1 | enlaces y texto; con texto blanco encima: 5,44:1 |
| Alternativa verde | `#2F6F5E` | 5,53:1 | texto y botón |
| Gris medio | `#8A919C` | 2,97:1 | **se rechaza**: no llega ni a texto (4,5) ni a borde de campo (3,0) |
| Gris claro | `#9AA3AE` | 2,39:1 | solo decoración |
| Borde suave | `#E8E2D8` | 1,21:1 | solo separador decorativo; el borde de un campo necesita 3:1 |

La trampa típica es el gris «elegante» de 2,97: parece suficiente y no llega. Por eso se calcula siempre.
