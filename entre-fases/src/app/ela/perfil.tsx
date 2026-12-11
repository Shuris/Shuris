import React from 'react';
import { Text } from 'react-native';
import { Card } from '../../components/Card';
import { Chip, ChipRow, Field, Header, ListEditor, Screen, SectionHeader, Segmented } from '../../components/ui';
import { DATE_TYPE_OPTIONS, INTEREST_OPTIONS } from '../../data/library';
import type { DateCategory, Diet, Interest, Profile } from '../../data/types';
import { INTEREST_LABEL } from '../../engine/personalize';
import { useStore } from '../../store';
import { colors, type } from '../../theme';

const DIETS: { id: Diet; label: string }[] = [
  { id: 'vegetariana', label: 'Vegetariana' },
  { id: 'vegana', label: 'Vegana' },
  { id: 'sem-lactose', label: 'Sem lactose' },
  { id: 'sem-gluten', label: 'Sem glúten' },
  { id: 'sem-alcool', label: 'Sem álcool' },
  { id: 'sem-cafeina', label: 'Sem cafeína' },
];

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export default function ProfileEdit() {
  const p = useStore((s) => s.profile);
  const update = useStore((s) => s.updateProfile);
  const set = <K extends keyof Profile>(k: K) => (v: Profile[K]) => update({ [k]: v } as Partial<Profile>);

  return (
    <Screen bottomGap={60}>
      <Header title="Conhecendo ela" subtitle="Perfil" />
      <Text style={[type.body, { marginBottom: 16 }]}>Tudo é salvo automaticamente, só neste aparelho. Adicione aos poucos — as ideias ficam mais pessoais a cada detalhe.</Text>

      <Card>
        <Field label="Nome" value={p.name} onChangeText={set('name')} placeholder="Nome dela" />
        <Field label="Apelido carinhoso" value={p.nickname} onChangeText={set('nickname')} placeholder="Como você a chama" />
      </Card>

      <SectionHeader title="Interesses" label="O que ela ama" />
      <ChipRow>
        {INTEREST_OPTIONS.map((i) => (
          <Chip key={i} label={INTEREST_LABEL[i as Interest]} selected={p.interests.includes(i)} onPress={() => update({ interests: toggle(p.interests, i) })} />
        ))}
      </ChipRow>
      <Card style={{ marginTop: 16 }}>
        <ListEditor label="Hobbies" values={p.hobbies} onChange={set('hobbies')} placeholder="Ex.: cerâmica, corrida" color={colors.mint} />
      </Card>

      <SectionHeader title="Gostos" label="Para surpresas certeiras" />
      <Card>
        <ListEditor label="Comidas favoritas" values={p.favoriteFoods} onChange={set('favoriteFoods')} placeholder="Ex.: brigadeiro" color={colors.peach} />
        <ListEditor label="Flores favoritas" values={p.flowers} onChange={set('flowers')} placeholder="Ex.: girassóis" color={colors.rose} />
        <ListEditor label="Cores favoritas" values={p.colors} onChange={set('colors')} placeholder="Ex.: azul-claro" color={colors.sky} />
        <ListEditor label="Livros favoritos" values={p.books} onChange={set('books')} placeholder="Título ou autora" color={colors.butter} />
        <ListEditor label="Filmes e séries" values={p.movies} onChange={set('movies')} placeholder="Ex.: Amélie" color={colors.lavender} />
        <ListEditor label="Lugares que ela gosta" values={p.places} onChange={set('places')} placeholder="Ex.: aquele café da esquina" color={colors.sage} />
      </Card>

      <SectionHeader title="Encontros" label="Do jeito dela" />
      <Text style={[type.label, { marginBottom: 8 }]}>Tipos preferidos</Text>
      <ChipRow>
        {DATE_TYPE_OPTIONS.map((d) => (
          <Chip key={d.id} label={d.label} selected={p.dateTypes.includes(d.id)} onPress={() => update({ dateTypes: toggle<DateCategory>(p.dateTypes, d.id) })} color={colors.lavender} />
        ))}
      </ChipRow>
      <Text style={[type.label, { marginTop: 16, marginBottom: 8 }]}>Ritmo que ela costuma preferir</Text>
      <Segmented
        options={[
          { id: 'calmo', label: 'Tranquilo' },
          { id: 'equilibrado', label: 'Equilibrado' },
          { id: 'animado', label: 'Agitado' },
        ]}
        value={p.vibe}
        onChange={(v) => update({ vibe: v })}
      />

      <SectionHeader title="Restrições" label="Se ela quiser compartilhar" />
      <Text style={[type.label, { marginBottom: 8 }]}>Alimentação</Text>
      <ChipRow>
        {DIETS.map((d) => (
          <Chip key={d.id} label={d.label} selected={p.diet.includes(d.id)} onPress={() => update({ diet: toggle(p.diet, d.id) })} color={colors.butter} />
        ))}
      </ChipRow>
      <Card style={{ marginTop: 16 }}>
        <ListEditor label="Alergias e intolerâncias" values={p.allergies} onChange={set('allergies')} placeholder="Ex.: amendoim, camarão" color="#F6D3D9" />
        <ListEditor label="Coisas que ela não gosta" values={p.dislikes} onChange={set('dislikes')} placeholder="Ex.: karaokê, lugares lotados" color={colors.white} />
        <Text style={[type.small, { marginTop: -6 }]}>Ideias com essas palavras deixam de ser sugeridas.</Text>
      </Card>

      <SectionHeader title="Observações livres" label="Notas" />
      <Card>
        <Field label="Anotações" value={p.notes} onChangeText={set('notes')} placeholder="Qualquer coisa que ajude a cuidar melhor dela…" multiline />
      </Card>
    </Screen>
  );
}
