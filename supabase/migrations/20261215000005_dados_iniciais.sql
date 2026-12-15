-- =====================================================================
-- Dados iniciais: configurações padrão (seções 4, 5, 8.1.6, 8.1.7, 11, 13, 14) e biblioteca de formatos (12.2)
-- Tudo editável pela tela de Configurações.
-- =====================================================================
insert into public.configuracoes (chave, valor, descricao) values
('modo_envio', '"teste"', 'teste: tudo vai para o contato de teste. producao: vai para os clientes. A variável MODO_ENVIO prevalece se for "teste".'),
('horarios', '{
  "fuso": "America/Sao_Paulo",
  "janela_envio_inicio": "08:00",
  "janela_envio_fim": "20:30",
  "resumo_gerar": "18:00",
  "resumo_enviar": "18:30",
  "resumo_alerta_pendentes": "20:00",
  "relatorio_semanal": "08:00",
  "feedback_semanal": "14:00"
}', 'Horários das rotinas (America/Sao_Paulo)'),
('dias_resumo_padrao', '[1,2,3,4,5]', 'Dias do resumo diário (0=domingo ... 6=sábado)'),
('slas', '{
  "acessos_horas": 48,
  "plano_validado_horas": 24,
  "entrega_editor_dias_uteis": 3,
  "subida_apos_aprovacao_horas": 24,
  "onboarding_max_dias": 10,
  "reuniao_mensal_dias": 30
}', 'SLAs padrão do POP'),
('limites_alertas', '{
  "sem_gasto_ate_hora": 14,
  "sem_leads_horas": 48,
  "cpl_alto_multiplicador": 1.5,
  "frequencia_7d_max": 3,
  "saldo_minimo_dias_verba": 3,
  "alerta_saldo_ativo": false
}', 'Limites do motor de alertas (seção 14). Saldo desligado até haver campo confiável na Meta.'),
('orcamento', '{"variacao_maxima_percentual": 20}', 'Limite de mudança de orçamento por vez em objeto ativo'),
('nomenclatura', '{
  "campanha": "{CODIGO} | LEADS | {DESTINO} | {AAAA-MM}",
  "conjunto": "{CODIGO} | {PUBLICO} | {GEO}",
  "anuncio": "{CODIGO} | {TIPO} | {NOME} | V{N}"
}', 'Padrão de nomes (seção 8.1.6)'),
('estrutura_padrao', '{
  "objetivo": "OUTCOME_LEADS",
  "orcamento_no_nivel": "CAMPANHA",
  "estrategia_lance": "LOWEST_COST_WITHOUT_CAP",
  "posicionamentos": "automaticos",
  "max_anuncios_por_conjunto": 6,
  "advantage_creative": false,
  "conjuntos": [
    {"nome_publico": "ABERTO 25-60", "geo": "RAIO_LOJA", "raio_km_padrao": 15, "idade_min": 25, "idade_max": 60, "generos": "todos", "advantage_audience": false},
    {"nome_publico": "ABERTO 25-60", "geo": "CIDADES_ESTRATEGICAS", "idade_min": 25, "idade_max": 60, "generos": "todos", "advantage_audience": false, "opcional": true}
  ]
}', 'Estrutura padrão inicial (seção 8.1.7)'),
('formulario_padrao', '{
  "tipo": "maior_intencao",
  "perguntas": [
    {"tipo": "FULL_NAME"},
    {"tipo": "PHONE", "rotulo": "Telefone (WhatsApp)"},
    {"tipo": "CITY"},
    {"tipo": "CUSTOM", "rotulo": "Qual ambiente você quer planejar?", "opcoes": ["Cozinha", "Quarto", "Closet", "Sala", "Banheiro", "Apartamento ou casa completa", "Outro"]},
    {"tipo": "CUSTOM", "rotulo": "Quanto pretende investir?", "opcoes": ["Até R$ 10 mil", "De R$ 10 mil a R$ 30 mil", "De R$ 30 mil a R$ 60 mil", "De R$ 60 mil a R$ 100 mil", "Acima de R$ 100 mil"]},
    {"tipo": "CUSTOM", "rotulo": "Para quando você quer fazer?", "opcoes": ["O quanto antes", "Em até 3 meses", "De 3 a 6 meses", "Só pesquisando"]}
  ]
}', 'Formulário padrão (seção 8.1.7). Exige a política de privacidade do cliente.'),
('formatos_criativo', '{"permitidos": ["imagem", "video_ate_10s", "video_ate_60s"]}', 'Formatos padrão (regra 2)'),
('retencao', '{"transcricoes_dias": 180}', 'Retenção das transcrições'),
('clickup_status', '{"em_revisao": "em revisão", "concluido": "concluído"}', 'Mapeamento de status do ClickUp'),
('notificacoes', '{"whatsapp_equipe": false, "email": false}', 'Canais extras para alertas críticos e altos')
on conflict (chave) do nothing;

insert into public.biblioteca_formatos (nome, descricao, estrutura, tipo, restricao) values
('Dor e Solução', 'Abre com um problema comum de quem quer planejar a casa e mostra a loja como a solução.', '["Gancho com a dor", "Consequência do problema", "Solução da loja", "Chamada para o formulário"]', 'ambos', null),
('Antes e Depois', 'Mostra o ambiente antes e depois do projeto da loja.', '["Ambiente antes", "Transformação", "Ambiente pronto", "Chamada"]', 'ambos', null),
('Erro Comum', 'Aponta um erro comum ao planejar móveis e como evitar.', '["Gancho: o erro", "Por que acontece", "Como a loja evita", "Chamada"]', 'ambos', null),
('Bastidores da Fábrica', 'Mostra a produção na fábrica própria da loja. Só para clientes com fábrica própria.', '["Fábrica em ação", "Cuidado com o acabamento", "Entrega", "Chamada"]', 'video', 'fabrica_propria'),
('Prova Social', 'Depoimento ou avaliação de cliente real da loja.', '["Depoimento", "Projeto entregue", "Chamada"]', 'ambos', null),
('Oferta Direta', 'Condição comercial clara (sem preço, a menos que autorizado).', '["Oferta", "Benefício", "Prazo", "Chamada"]', 'ambos', null),
('Institucional', 'Quem somos: história, equipe e diferenciais da loja.', '["Quem somos", "Diferenciais", "Projetos", "Chamada"]', 'ambos', null),
('Oferta com Preço', 'Oferta com preço explícito. Só com autorização expressa do cliente.', '["Ambiente", "Preço autorizado", "Condição", "Chamada"]', 'ambos', 'preco_autorizado'),
('Segmentado por Cidade', 'Fala diretamente com moradores de uma cidade atendida.', '["Gancho com a cidade", "Projetos na região", "Chamada"]', 'ambos', null),
('Por que nos Escolher', 'Lista os motivos para escolher a loja.', '["Gancho", "Motivo 1", "Motivo 2", "Motivo 3", "Chamada"]', 'ambos', null),
('Case de Projeto Entregue', 'Conta a história de um projeto entregue, do pedido à entrega.', '["Pedido do cliente", "Projeto", "Resultado", "Chamada"]', 'ambos', null)
on conflict (nome) do nothing;
