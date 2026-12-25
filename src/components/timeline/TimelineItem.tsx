import React, { useState } from 'react';
import { Box, Flex } from '@chakra-ui/react';
import { motion } from 'framer-motion';
import { TimelineItem as TimelineItemType } from 'components/timeline/types';
import { particleConfig } from 'components/timeline/config';
import TimelineCard from 'components/timeline/TimelineCard';
import TimelineIcon from 'components/timeline/TimelineIcon';
import AnimatedParticleContainer from 'components/timeline/AnimatedParticleContainer';
import { useParticleAnimation } from 'components/timeline/useParticleAnimation';

const MotionBox = motion(Box);

interface TimelineItemProps {
  item: TimelineItemType;
  index: number;
}

/**
 * True for an item that is on screen as static HTML at the moment React takes the page over (see
 * mount.tsx), and for every item in that HTML: text being read must not vanish to animate back in.
 */
const isAlreadyShown = (elementId: string) => {
  if (typeof document === 'undefined') return true;
  const prerendered = document.getElementById(elementId);
  return !!prerendered && prerendered.getBoundingClientRect().top < window.innerHeight;
};

const TimelineItem: React.FC<TimelineItemProps> = ({ item, index }) => {
  const isLeft = index % 2 === 0;
  const elementId = `timeline-${item.id}`;
  const [alreadyShown] = useState(() => isAlreadyShown(elementId));

  const { particles, dimensions, handleClick, setIsHovered, controls } = useParticleAnimation({
    isCircle: true,
    offsetX: 18,
    offsetY: 18,
    scaleAnimation: { peak: 1.4, hover: 1.2 },
    particleCount: particleConfig.icon.count,
    particleDuration: particleConfig.icon.duration * 1000
  });

  return (
    <MotionBox
      id={elementId}
      initial={alreadyShown ? false : { opacity: 0, x: isLeft ? -50 : 50 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration: 0.5, delay: index * 0.1 }}
      w="full"
    >
      <Flex
        direction={{ base: 'column', md: 'row' }}
        align="center"
        justify="center"
        position="relative"
      >
        <TimelineCard item={item} isLeft={isLeft} />

        <Box
          position={{ base: 'relative', md: 'absolute' }}
          left={{ base: 'auto', md: '50%' }}
          transform={{ base: 'none', md: 'translateX(-50%)' }}
          order={{ base: 0, md: 1 }}
          mb={{ base: 4, md: 0 }}
          overflow="visible"
          zIndex={50}
        >
          <AnimatedParticleContainer
            particles={particles}
            dimensions={dimensions}
            isCircle={true}
            position={{
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)"
            }}
            containerStyle={{
              width: "120px",
              height: "120px"
            }}
            config={particleConfig.icon}
          />

          <TimelineIcon
            icon={item.icon}
            isHighlighted={!!item.highlight}
            onClick={handleClick}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            animate={controls}
          />
        </Box>

        <Box
          display={{ base: 'none', md: 'block' }}
          w="42%"
          order={{ md: isLeft ? 2 : 0 }}
        />
      </Flex>
    </MotionBox>
  );
};

export default TimelineItem;
