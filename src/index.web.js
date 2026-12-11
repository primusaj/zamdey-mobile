import { AppRegistry } from 'react-native';
import App from '../App';

AppRegistry.registerComponent('Zamdey', () => App);

const rootTag = document.getElementById('root');
if (rootTag) {
  AppRegistry.runApplication('Zamdey', { rootTag });
}
