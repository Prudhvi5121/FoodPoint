import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FoodImageComponent } from '../shared/components/food-image.component';
import { LucideClock, LucideGraduationCap, LucideStar, LucideZap } from '@lucide/angular';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [
    RouterModule,
    FoodImageComponent,
    LucideClock,
    LucideGraduationCap,
    LucideStar,
    LucideZap
  ],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss']
})
export class LandingComponent {}
