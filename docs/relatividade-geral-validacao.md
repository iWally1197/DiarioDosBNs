# Laboratório de Relatividade Geral — validação da física (Etapa 1)

Gerado por `node laboratorio-relatividade-geral/fisica/relatorio.mjs` em 10/12/2026. Testes: `npm run test:relatividade`.
Unidades geométricas (G = c = M = 1) quando aparece "M"; SI no resto.

| Grandeza | Calculado | Referência | Fonte | Diferença relativa |
|---|---|---|---|---|
| Raio de Schwarzschild do Sol | 2953,2501 m | 2953,2501 m | 2GM☉/c², IAU 2015 | 8,1·10⁻⁹ |
| Esfera de fótons / ISCO / b crítico (M = 1) | 3,000 / 6,000 / 5,19615 | 3 / 6 / 3√3 = 5,19615 | Schutz, cap. 11 | < 10⁻¹⁴ |
| Símbolos de Christoffel de Schwarzschild | diferenciação automática | Γ^r_tt = M(r−2M)/r³ etc. | Carroll, eq. 5.15 | 1,1·10⁻¹⁶ |
| Maior componente de Ricci (vácuo) | Schw. 3,26·10⁻¹³; Kerr BL 2,00·10⁻¹²; Kerr–Schild 5,10·10⁻¹⁴ | 0 | equações de Einstein no vácuo | — |
| Escalar de Kretschmann de Kerr (χ = 0,7, r = 4,5M) | 0,0039660946 | 0,0039660946 | forma fechada (Henry 2000) | 1,9·10⁻¹² |
| ISCO de Kerr, χ = 0,9 (prógrada / retrógrada) | 2,3209 / 8,7174 M | 2,3209 / 8,7174 M | Bardeen, Press & Teukolsky 1972 | < 10⁻⁴ |
| Bordas da sombra de Kerr, χ = 0,999, vista do equador | −2,078 / 6,998 M | → −2 / 7 M quando χ → 1 | Bardeen 1973 | coerente |
| Precessão por volta, rp = 20M, ra = 60M | 0,7439183211 rad (geodésica numérica) | 0,7439183211 rad | integral elíptica exata (Darwin 1959) | 2,1·10⁻¹¹ |
| Avanço do periélio de Mercúrio | 42,981″/século | 42,98″/século | Einstein 1915; Clemence 1947 | — |
| Ângulo varrido pela luz (b = 10M, até 1000M) | 1,855994054 rad | 1,855994054 rad | quadratura exata | 2,8·10⁻¹³ |
| Desvio da luz rasante ao Sol | 1,7512″ | 1,7512″ (4GM/c²R) | Einstein 1915; Dyson et al. 1920 | — |
| Fóton com b = 5,0M / 5,4M | capturada / escapou | capturada / escapou (limite 3√3 M = 5,196M) | Schutz, §11.5 | — |
| Tempo próprio da queda de 10M até o horizonte | 33,70086985 M | 33,70086985 M | cicloide (Misner, Thorne & Wheeler §25.5) | 2,5·10⁻¹² |
| Órbita inclinada em Kerr (χ = 0,9), 3000M de tempo próprio | ΔE 7,3·10⁻¹⁰; ΔL_z 3,1·10⁻¹²; ΔQ/Q 1,9·10⁻¹¹; u·u+1 3,1·10⁻⁹ | conservadas exatamente | simetrias de Kerr; Carter 1968 | erro numérico |
| Relógio do GPS em relação ao solo | 4,46471·10⁻¹⁰ (38,575 μs/dia) | 4,4647·10⁻¹⁰ (38,575 μs/dia) | Ashby 2003, Living Rev. Relativ. 6, 1 | 2,9·10⁻⁶ |
| Raio de Einstein (1 M☉, D_L = 4 kpc, D_S = 8 kpc) | 1,0090 mas | 1,0089 mas | Paczyński 1986 | 3,7·10⁻⁵ |
| Ṗ do pulsar binário de Hulse–Taylor | −2,40210·10⁻¹² | −2,40263·10⁻¹² | Weisberg & Huang 2016 | 2,2·10⁻⁴ |
| Einstein–Infeld–Hoffmann, 2 corpos: termo de 1PN da aceleração relativa | equações de N corpos | fórmula de 2 corpos | Blanchet 2014, eq. 203 | 1,0·10⁻¹⁵ |
| 1PN: precessão para razões de massa 1; 0,1; 0,001 | medida no integrador (6 órbitas) | 6πGM/(c²a(1−e²)) | Robertson 1938; Damour & Deruelle 1985 | < 2 % (ordem GM/(c²a) ≈ 10⁻³) |
| 1PN, 3 corpos: variação máxima da energia e do momento ao dobrar c | caem 15,86× e 15,84× (newtoniana: 3,98×) | 16× (erro ∝ c⁻⁴); newtoniana 4× (∝ c⁻²) | Landau & Lifshitz §106 | coerente |
| Luminosidade do Sol por 4πR²σT⁴ | 3,8280·10²⁶ W | 3,828·10²⁶ W | IAU 2015 B3 | 2,4·10⁻⁶ |
| Raio de Sirius B (1,02 M☉) pela relação de Nauenberg | 0,007736 R☉ | 0,008098 R☉ (medido) | Bond et al. 2017 | 4,5·10⁻² |
| Cromaticidade do corpo negro a 2856 K | (0,4464; 0,4085) | (0,4476; 0,4074) | iluminante A da CIE | < 0,002 |

## Contrato "posicionar não é inserir"
- Um objeto em posicionamento (que só existe na interface) não muda nada: dois mundos, com e sem esse objeto sendo arrastado, evoluem de forma **idêntica bit a bit**.
- Editar um corpo o retira da física: o mundo evolui exatamente como um mundo que nunca o teve; cancelar devolve o estado exato e a evolução seguinte é idêntica bit a bit à de quem nunca editou; concluir duas vezes não duplica.
- Inserir só tem efeito a partir do passo seguinte; colisões fundem corpos conservando massa e momento.

## Testes que pegam erros (mutação)
31 defeitos foram introduzidos de propósito, um de cada vez, numa cópia dos módulos (fatores de 1 % a 2 % em fórmulas, sinais trocados, coeficientes do integrador, regras do mundo físico). **Todos os 31 fizeram algum teste falhar.** Dois escaparam na primeira rodada (fator de Lorentz do relógio em movimento e o id do corpo ao cancelar uma edição); os testes foram reforçados e passaram a pegá-los.

## O que ainda não foi verificado
- Coerência entre a tela e o modelo (Etapa 2) e os textos didáticos (Etapa 3).
- Precessão relativística em órbitas de vários corpos com o modelo 1PN fora dos casos de dois corpos.
- Desempenho dos integradores no navegador (Etapa 2).
