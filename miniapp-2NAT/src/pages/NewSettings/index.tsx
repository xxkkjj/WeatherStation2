import React, { useState } from 'react';
import {
  Picker,
  router,
  Text,
  View,
  Switch,
  Button,
  publishDps,
  usePageEvent,
  getDpsInfos
} from '@ray-js/ray';
import Styles from './index.module.less';
import { NavBar } from '@ray-js/smart-ui';
import Strings from '@/i18n';
import { useDevice } from '@ray-js/panel-sdk';
import { base64ToRaw } from '@ray-js/panel-sdk/lib/utils';

export function Setting() {
  const [nightModeEnabled, setNightModeEnabled] = useState(false);
  const [startTime, setStartTime] = useState('22:00');
  const [endTime, setEndTime] = useState('06:00');
  const [brightnessIndex, setBrightnessIndex] = useState(2);

  const deviceId = useDevice(device => device.devInfo.devId);

  const timeOptions = Array.from({ length: 24 }, (_, i) =>
    `${i.toString().padStart(2, '0')}:00`
  );

  const brightnessOptions = ['L1', 'L2', 'L3', 'L4', 'L5'];

  const onClickLeft = () => router.back();

  // 接收设备数据
  usePageEvent('onShow', () => {
    getDpsInfos({
      devId: deviceId,
      gwId: deviceId
    })
      .then(res => {
        const code = base64ToRaw(res.find(item => item.dpId == 136)?.value || '');
        console.log('夜间时段设置：', code);
        parseNighttimeSetting(code);
      })
      .catch(error => {
        console.log('失败：' + error);
      });
  });

  // 解析编码
  const parseNighttimeSetting = (code: string) => {
    if (code.length !== 6) {
      console.error('编码格式不正确，应为6位十六进制字符串');
      return;
    }

    const switchHex = code.slice(0, 2);
    const startHex = code.slice(2, 4);
    const endHex = code.slice(4, 6);

    setNightModeEnabled(switchHex === '01');

    const startHour = parseInt(startHex, 16);
    setStartTime(`${startHour.toString().padStart(2, '0')}:00`);

    const endHour = parseInt(endHex, 16);
    setEndTime(`${endHour.toString().padStart(2, '0')}:00`);
  };

  // 获取编码
  const getHexCode = (enabled: boolean, start: string, end: string) => {
    const statusHex = enabled ? '01' : '00';
    const startHour = parseInt(start.split(':')[0], 10);
    const endHour = parseInt(end.split(':')[0], 10);
    const startHex = startHour.toString(16).padStart(2, '0').toUpperCase();
    const endHex = endHour.toString(16).padStart(2, '0').toUpperCase();
    return statusHex + startHex + endHex;
  };

  // 发送到设备
  const sendtodevice = (enabled = nightModeEnabled, start = startTime, end = endTime) => {
    const code = getHexCode(enabled, start, end);
    console.log('发送数据到设备，编码:', code);

    publishDps({
      deviceId,
      dps: { 136: code },
      mode: 1,
      pipelines: [0, 1, 2, 3, 4, 5, 6],
      options: {},
      success: res => {
        console.log('成功发送到设备：', res);
      },
      fail: error => {
        console.log('发送到设备失败：', error);
      }
    });
  };
  //页面销毁下发数据：
  usePageEvent('onUnload', () => {
    sendtodevice();
    console.log('页面卸载，发送数据到设备');
  });
  return (
    <>
      <NavBar title="SETTING" leftArrow onClickLeft={onClickLeft} onClick={() => {
          console.log('夜间模式已开启:', nightModeEnabled);
          console.log('开始时间:', startTime);
          console.log('结束时间:', endTime);
          console.log('亮度等级:', brightnessOptions[brightnessIndex]);
          console.log('编码:', getHexCode(nightModeEnabled, startTime, endTime));
          sendtodevice(nightModeEnabled, startTime, endTime);
        }} />

      <View className={Styles.settingCard}>
        <View className={Styles.cardHeader}>
          <Text className={Styles.cardTitle}>{Strings.getLang('nighttime')}</Text>
          <Switch
            checked={nightModeEnabled}
            onChange={e => {
              setNightModeEnabled(e.detail.value);
              // 开关变化后立即下发
              setTimeout(() => {
                sendtodevice(e.detail.value, startTime, endTime);
              }, 0);
            }}
          />
        </View>

        <View className={Styles.timeRow}>
          <View className={Styles.timeBlock}>
            <Picker
              range={timeOptions}
              value={timeOptions.indexOf(startTime)}
              onChange={e => {
                const selected = timeOptions[e.detail.value];
                setStartTime(selected);
              }}
            >
              <View className={Styles.timeText}>{startTime}</View>
            </Picker>
          </View>
          <Text className={Styles.wave}>~</Text>
          <View className={Styles.timeBlock}>
            <Picker
              range={timeOptions}
              value={timeOptions.indexOf(endTime)}
              onChange={e => {
                const selected = timeOptions[e.detail.value];
                setEndTime(selected);
              }}
            >
              <View className={Styles.timeText}>{endTime}</View>
            </Picker>
          </View>
        </View>

        {/* 可选亮度设置块（目前注释掉）
        <View className={Styles.brightnessRow}>
          <Text className={Styles.label}>亮度：</Text>
          <Picker
            range={brightnessOptions}
            value={brightnessIndex}
            onChange={e => setBrightnessIndex(e.detail.value)}
          >
            <View className={Styles.brightnessText}>
              {brightnessOptions[brightnessIndex]}
            </View>
          </Picker>
        </View> */}
      </View>

      {/* <Button
        className={Styles.printBtn}
        type="primary"
        onClick={() => {
          console.log('夜间模式已开启:', nightModeEnabled);
          console.log('开始时间:', startTime);
          console.log('结束时间:', endTime);
          console.log('亮度等级:', brightnessOptions[brightnessIndex]);
          console.log('编码:', getHexCode(nightModeEnabled, startTime, endTime));
          sendtodevice(nightModeEnabled, startTime, endTime);
        }}
      >
        保存
      </Button> */}
    </>
  );
}

export default Setting;