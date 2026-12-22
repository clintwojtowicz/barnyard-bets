import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RCColors } from '../theme/raccoonCreek';

interface ScoreBadgeProps {
  score: number | null | undefined;
  par: number;
  size?: 'sm' | 'md';
}

/**
 * Classic golf scorecard notation:
 * - Eagle or better (<= -2): double gold circle
 * - Birdie (-1): single Rooster-red circle
 * - Par (0): clean bold numeral
 * - Bogey (+1): single slate rounded square
 * - Double bogey+ (>= +2): double slate rounded square
 */
export function ScoreBadge({ score, par, size = 'sm' }: ScoreBadgeProps) {
  const dim = size === 'sm' ? 28 : 36;
  const fontSize = size === 'sm' ? 13 : 17;

  if (score === null || score === undefined) {
    return (
      <View style={[styles.cell, { width: dim, height: dim }]}>
        <Text style={[styles.emptyText, { fontSize }]}>–</Text>
      </View>
    );
  }

  const diff = score - par;

  if (diff <= -2) {
    return (
      <View
        style={[
          styles.outerCircle,
          {
            width: dim,
            height: dim,
            borderRadius: dim / 2,
            borderColor: RCColors.eagle,
            backgroundColor: RCColors.brassLight,
          },
        ]}
      >
        <View
          style={[
            styles.innerShape,
            {
              width: dim - 6,
              height: dim - 6,
              borderRadius: (dim - 6) / 2,
              borderColor: RCColors.eagle,
            },
          ]}
        >
          <Text style={[styles.scoreText, { fontSize, color: RCColors.eagle }]}>
            {score}
          </Text>
        </View>
      </View>
    );
  }

  if (diff === -1) {
    return (
      <View
        style={[
          styles.outerCircle,
          {
            width: dim,
            height: dim,
            borderRadius: dim / 2,
            borderColor: RCColors.birdie,
            backgroundColor: RCColors.birdieBg,
          },
        ]}
      >
        <Text style={[styles.scoreText, { fontSize, color: RCColors.birdie }]}>
          {score}
        </Text>
      </View>
    );
  }

  if (diff === 0) {
    return (
      <View style={[styles.cell, { width: dim, height: dim }]}>
        <Text style={[styles.scoreText, { fontSize, color: RCColors.ink }]}>
          {score}
        </Text>
      </View>
    );
  }

  if (diff === 1) {
    return (
      <View
        style={[
          styles.outerSquare,
          {
            width: dim,
            height: dim,
            borderColor: RCColors.bogey,
            backgroundColor: RCColors.bogeyBg,
          },
        ]}
      >
        <Text style={[styles.scoreText, { fontSize, color: RCColors.bogey }]}>
          {score}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.outerSquare,
        {
          width: dim,
          height: dim,
          borderColor: RCColors.doubleBogey,
          backgroundColor: '#E8EDF2',
        },
      ]}
    >
      <View
        style={[
          styles.innerShape,
          {
            width: dim - 6,
            height: dim - 6,
            borderRadius: 4,
            borderColor: RCColors.doubleBogey,
          },
        ]}
      >
        <Text
          style={[styles.scoreText, { fontSize, color: RCColors.doubleBogey }]}
        >
          {score}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerCircle: {
    borderWidth: 1.75,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerSquare: {
    borderWidth: 1.75,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerShape: {
    borderWidth: 1.25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  emptyText: {
    color: RCColors.inkSubtle,
    fontWeight: '500',
  },
});
