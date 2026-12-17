# Como interpretar o EcoPulse

O registro local informa tokens, não o servidor usado. A faixa é uma análise de sensibilidade, **não** um intervalo de confiança.

O Google publicou 0,24 Wh e 0,26 mL para o prompt de texto mediano do Gemini Apps [1]. A Epoch AI estimou aproximadamente 0,3 Wh para uma consulta típica ao GPT-4o [2]. Produtos, amostras e métodos diferem. Nenhum dos valores calibra uma sessão de programação nem permite deduzir energia de TI por token. Li e colaboradores discutem a pegada hídrica da IA e a importância de onde e quando ela é executada [3].

## Hipóteses do software

- **Tokens equivalentes** = saída + 0,25 × (entrada não armazenada + gravações no cache) + 0,10 × leituras do cache. Os pesos são heurísticos. Sem reuso, as leituras recebem o peso da entrada, mantendo o volume fixo. Não é uma economia medida.
- **Energia de TI** = equivalentes / 1.000 × coeficiente da família. Em Wh por mil, pequeno: 0,05–0,15; médio: 0,3–1; grande: 0,6–2. O painel varia apenas este parâmetro; o perfil médio aproxima modelos desconhecidos.
- **Energia total** = energia de TI × 1,2 (PUE). Não reaplique esse fator sobre energia que já inclua a infraestrutura.
- **Água** = kWh de TI × WUE local + kWh totais × fator hídrico elétrico. Cenários locais em L/kWh de TI: evaporativo 1,2; híbrido 0,6; circuito fechado 0,05; direto no chip 0,01. Os dois últimos pressupõem rejeição de calor predominantemente seca. O tipo de placa ou circuito sozinho não determina o uso da torre.
- **Emissões operacionais** = kWh totais × fator elétrico. Global, EUA, UE e Brasil usam respectivamente 480, 370, 250 e 90 g CO₂e/kWh. Os fatores hídricos, na mesma ordem, são 3,1; 3,1; 2,5 e 3,1 L/kWh. São cenários ilustrativos, não médias oficiais. No Brasil, atribuir ou não a evaporação de reservatórios à geração hidrelétrica altera o resultado. Não confunda CO₂ com CO₂e, nem retirada de água com consumo.

Não entram fabricação, treinamento ou o dispositivo do usuário. Os valores reais podem ficar fora da faixa. Consulte `src/math/benchmarks.ts` para as constantes.

## Sources

[1] https://arxiv.org/abs/2508.15734 — Measuring the Environmental Impact of Delivering AI at Google Scale (2025)
[2] https://epoch.ai/gradient-updates/how-much-energy-does-chatgpt-use — Epoch AI · How much energy does ChatGPT use? (2025)
[3] https://arxiv.org/abs/2304.03271 — Li et al. · Making AI Less Thirsty
